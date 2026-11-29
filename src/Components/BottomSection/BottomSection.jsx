
import React, { useState, useEffect, useCallback, useRef } from "react"
import { useNotification } from "../../contexts/NotificationContext"
import { API_BASE_URL, isDevelopment } from '../../config/apiConfig.js';
import { axiosInstance } from '../../utils/authService';
import "./BottomSection.css"
import { getTeamSupervisors } from "../../utils/teamSupervisor"
import TeamRosterSections from "../TeamProfilePage/TeamRosterSections"

const BottomSection = ({ currentStudentId = null, user = null }) => {
  const [teamMembers, setTeamMembers] = useState([])
  const [reviewers, setReviewers] = useState([])
  const [capstoneSupervisor, setCapstoneSupervisor] = useState([])
  const [teamLeaderAccountId, setTeamLeaderAccountId] = useState(null)
  const [teamClassInfo, setTeamClassInfo] = useState({ id: null, name: null })
  const [loading, setLoading] = useState(true)
  const [hasTeam, setHasTeam] = useState(true)
  const { showError } = useNotification()

  // Use the passed currentStudentId or fall back to user.id
  const effectiveStudentId = currentStudentId || user?.id || user?.Id || user?.accountId || user?.AccountId
  const MAX_RETRIES = 3
  const RETRY_DELAY = 1000

  const abortControllerRef = useRef(null)
  const isMountedRef = useRef(true)

  // Helper functions
  const extractArrayFromResponse = useCallback((data, fallbackKeys = []) => {
    if (isDevelopment() === 'development') {
      console.log("Extracting array from response data");
    }
    
    if (Array.isArray(data)) {
      return data
    }

    for (const key of ["$values", "teamMembers", "data", ...fallbackKeys]) {
      if (data?.[key] && Array.isArray(data[key])) {
        return data[key]
      }
    }

    return []
  }, [])

  const extractReviewersFromResponse = useCallback((reviewersData) => {
    if (isDevelopment() === 'development') {
      console.log("Extracting reviewers from response data");
    }
    
    if (Array.isArray(reviewersData)) {
      return reviewersData
    }

    for (const key of ["$values", "reviewers", "data"]) {
      if (reviewersData?.[key] && Array.isArray(reviewersData[key])) {
        return reviewersData[key]
      }
    }

    return []
  }, [])

  const determineRole = useCallback((reviewer) => {
    const roleMap = {
      1: "Engineer",
      2: "Engineer", 
      3: "Engineer",
      4: "Engineer",
      5: "Engineer",
      6: "Engineer",
      7: "Engineer",
      8: "Engineer",
      9: "Engineer",
      10: "Engineer"
    }
    const role = roleMap[reviewer.roleId] || "Engineer"
    return role;
  }, [])

  const fetchTeamData = useCallback(
    async (attempt = 0) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      abortControllerRef.current = new AbortController()

      try {
        const axiosConfig = {
          signal: abortControllerRef.current.signal,
          timeout: 15000,
        }

        // Fetch all data in parallel for better performance
        const [teamMemberResponse, teamResponse] = await Promise.all([
          axiosInstance.get(`/TeamMembers`),
          axiosInstance.get(`/Teams`)
        ]);
        
        const allTeamMembers = extractArrayFromResponse(teamMemberResponse.data)

        if (!isMountedRef.current) return

        const currentStudentTeam = allTeamMembers.find((tm) => tm.teamMemberAccountId === effectiveStudentId)

        if (!currentStudentTeam) {
          setHasTeam(false)
          setCapstoneSupervisor([])
          setLoading(false)
          return
        }
        setHasTeam(true)

        const studentTeamMembers = allTeamMembers.filter((tm) => tm.teamId === currentStudentTeam.teamId)
        
        // Handle team data safely
        const teamsData = extractArrayFromResponse(teamResponse.data);
        const team = teamsData.find(t => t.id === currentStudentTeam.teamId);

        const leaderId = team?.teamLeaderAccountId ?? team?.TeamLeaderAccountId ?? null;
        setTeamLeaderAccountId(leaderId);

        // Build member details directly from TeamMembers API to avoid forbidden Account/{id} calls
        const teamMembersWithDetails = studentTeamMembers.map((tm) => {
          const memberId = tm.teamMemberAccountId || tm.TeamMemberAccountId;
          const isLeader = Boolean(leaderId && (String(memberId) === String(leaderId)));
          const memberName = tm.memberName || tm.MemberName || "Unknown Member";
          return {
            name: memberName,
            fullName: memberName,
            id: memberId,
            accountId: memberId,
            role: tm.teamMemberDescription || tm.TeamMemberDescription || (isLeader ? "Team Leader" : "Team Member"),
            email: tm.memberEmail || tm.MemberEmail || "",
            isLeader: isLeader,
          };
        });

        if (!isMountedRef.current) return
        setTeamMembers(teamMembersWithDetails)

        // Get class ID for reviewers
        let classId = team?.classId;
        let className = team?.className;
        
        if (isDevelopment() === 'development') {
          console.log("Initial classId from team:", classId);
          console.log("Initial className from team:", className);
        }
        
        // If team doesn't have classId, try to get it from student extension
        if (!classId) {
          try {
            const studentExtResponse = await axiosInstance.get(`/Dashboard/Student/${effectiveStudentId}`);
            if (studentExtResponse.data?.StudentExtension?.ClassId) {
              classId = studentExtResponse.data.StudentExtension.ClassId;
              if (isDevelopment() === 'development') {
                console.log("Got classId from student extension:", classId);
              }
            }
          } catch (extError) {
            if (isDevelopment() === 'development') {
              console.warn("Error fetching student extension:", extError);
            }
          }
        }
        
        if (isDevelopment() === 'development') {
          console.log("Final classId for reviewers:", classId);
          console.log("Final className for reviewers:", className);
        }

        // Note: We don't fetch class details separately since the ClassController doesn't have a GET by ID endpoint
        // We'll use whatever class name we have from the team data
        if (!className && classId) {
          if (isDevelopment() === 'development') {
            console.log(`No className available for classId: ${classId}. The ClassController doesn't have a GET by ID endpoint.`);
          }
        }

        // Set team class info
        setTeamClassInfo({ id: classId, name: className });

        // Fetch engineers (previously reviewers) and supervisors in parallel
        const fetchPromises = [];
        
        if (classId) {
          if (isDevelopment() === 'development') {
            console.log(`Fetching reviewers for classId: ${classId}`);
          }
          fetchPromises.push(
            axiosInstance.get(`/Account/Reviewers/ByClass/${classId}`)
              .then(reviewerResponse => {
                if (isDevelopment() === 'development') {
                  console.log("Reviewers API call successful");
                }
                
                const reviewersArray = extractReviewersFromResponse(reviewerResponse.data)
                
                // Check if the data is sample data or real data
                const isSampleData = reviewersArray.some(reviewer => 
                  reviewer.email === "ahmed@example.com" || 
                  reviewer.email === "sarah@example.com"
                );
                
                if (isSampleData) {
                  if (isDevelopment() === 'development') {
                    console.log("API returned sample data - no real reviewers found for this class");
                  }
                  return []; // Return empty array to show "No reviewers found"
                }
                
                // Accept all engineers since they're already filtered by class from the API
                const filteredReviewers = reviewersArray;
                
                const mappedReviewers = filteredReviewers.map((reviewer) => {
                  const reviewerName = reviewer.fullNameEn || reviewer.name || "Unknown Engineer";
                  return {
                    name: reviewerName,
                    fullName: reviewerName,
                    role: "Engineer",
                    id: reviewer.accountId || reviewer.id,
                    email: reviewer.email || "",
                    assignedClassId: classId, // Since API already filtered by class
                  };
                });
                
                return mappedReviewers;
              })
              .catch(error => {
                if (isDevelopment() === 'development') {
                  console.warn("Error fetching reviewers:", error)
                }
                return []
              })
          );
        } else {
          fetchPromises.push(Promise.resolve([]));
        }

        const [reviewersList] = await Promise.all(fetchPromises);
        const supervisorsList = getTeamSupervisors(team);

        if (!isMountedRef.current) return;
        setReviewers(reviewersList);
        setCapstoneSupervisor(supervisorsList);

        setLoading(false)
        setRetryCount(0)
      } catch (error) {
        if (isDevelopment() === 'development') {
          console.error("Error fetching team data:", error)
        }
        
        if (attempt < MAX_RETRIES && isMountedRef.current) {
          if (isDevelopment() === 'development') {
            console.log(`Retrying... Attempt ${attempt + 1}/${MAX_RETRIES}`)
          }
          setRetryCount(attempt + 1)
          
          setTimeout(() => {
            if (isMountedRef.current) {
              fetchTeamData(attempt + 1)
            }
          }, RETRY_DELAY * (attempt + 1))
        } else {
          showError(error.message || "Failed to load team data")
          setLoading(false)
        }
      }
    },
    [effectiveStudentId, API_BASE_URL, extractArrayFromResponse, extractReviewersFromResponse, determineRole]
  )

  useEffect(() => {
    fetchTeamData()
    
    return () => {
      isMountedRef.current = false
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [fetchTeamData])

  if (!hasTeam) {
    return null
  }

  return (
    <section
      className="bottom-section"
      role="region"
      aria-label="Team information"
    >
      <TeamRosterSections
        members={teamMembers}
        reviewers={reviewers}
        supervisors={capstoneSupervisor || []}
        teamLeaderAccountId={teamLeaderAccountId}
        className="bottom-roster-grid"
        loading={loading}
      />
    </section>
  )
}

export default React.memo(BottomSection)

// Note: This component now receives dynamic user data from the Dashboard
// No more hardcoded fallback values, uses currentStudentId prop instead
