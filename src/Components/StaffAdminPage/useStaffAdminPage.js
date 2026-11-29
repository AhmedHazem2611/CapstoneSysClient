import { useState, useEffect, useRef } from "react"
import { isDevelopment } from "../../config/apiConfig"
import { staffAdminService } from "../../utils/staffAdminService"
import { axiosInstance } from "../../utils/authService"
import { authService } from "../../utils/authService"
import { validatePasswordComplexity } from "../../utils/inputValidation"
import toast from "react-hot-toast"

export const useStaffAdminPage = () => {
  const [activeSection, setActiveSection] = useState("accounts")
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [editingAccount, setEditingAccount] = useState(null)
  const [editingTeam, setEditingTeam] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [assignLeaderFor, setAssignLeaderFor] = useState(null)
  const [availableTeamsByClass, setAvailableTeamsByClass] = useState([])

  const [accounts, setAccounts] = useState([])
  const [teams, setTeams] = useState([])
  const [roles, setRoles] = useState([])
  const [classes, setClasses] = useState([])
  const [teamGradeFilter, setTeamGradeFilter] = useState("")
  const [teamMembers, setTeamMembers] = useState([])
  const [loading, setLoading] = useState(false)
  const [userRole, setUserRole] = useState(null)
  const [currentUserId, setCurrentUserId] = useState(null)

  const [selectedAccounts, setSelectedAccounts] = useState(new Set())
  const [selectedTeams, setSelectedTeams] = useState(new Set())
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const selectAllAccountsRef = useRef(null)

  useEffect(() => {
    checkUserRole()
    loadAccounts()
    loadRoles()
    loadClasses()
    loadTeams()
    loadTeamMembers()
  }, [])

  const normalizeRoleName = (rawRole) => {
    if (!rawRole) return rawRole
    const role = String(rawRole).trim()
    const map = new Map([
      ["superadmin", "Super Admin"],
      ["super admin", "Super Admin"],
      ["super_admin", "Super Admin"],
      ["staffadmin", "Staff Admin"],
      ["staff admin", "Staff Admin"],
      ["staff_admin", "Staff Admin"],
      ["engineer", "Engineer"],
      ["student", "Student"],
    ])
    const key = role.toLowerCase()
    return map.get(key) || role
  }

  const loadTeamMembers = async () => {
    try {
      const res = await axiosInstance.get(`/TeamMembers`)
      const list = Array.isArray(res.data) ? res.data : res.data?.$values || []
      const norm = list.map((tm) => ({
        id: tm.id ?? tm.Id,
        teamId: tm.teamId ?? tm.TeamId,
        teamMemberAccountId: tm.teamMemberAccountId ?? tm.TeamMemberAccountId,
        memberName: tm.memberName ?? tm.MemberName ?? "Member",
      }))
      setTeamMembers(norm)
    } catch (err) {
      setTeamMembers([])
    }
  }

  const normalizeForCompare = (value) => {
    if (!value) return ""
    return String(value).toLowerCase().replace(/\s|_/g, "")
  }

  const getAccountRoleForCompare = (account) => {
    const raw = (account && (account.roleName ?? account.role)) || ""
    return normalizeForCompare(raw)
  }

  const checkUserRole = async () => {
    try {
      const userData = authService.getStoredUser()
      if (!userData) {
        toast.error("Please log in to access this page")
        return
      }
      setUserRole(userData.role)
      setCurrentUserId(userData.id)
    } catch (err) {
      if (isDevelopment() === "development") {
        console.error("Error checking user role:", err)
      }
    }
  }

  const loadAccounts = async () => {
    try {
      setLoading(true)
      const data = await staffAdminService.getAllAccounts()
      const accountsArray = data?.$values || data || []
      setAccounts(Array.isArray(accountsArray) ? accountsArray : [])
    } catch (err) {
      if (String(err.message || "").includes("Not allowed (403)")) {
        toast.error("Not allowed: you do not have permission to access accounts.")
      } else {
        toast.error(`Error loading accounts: ${err.message}`)
      }
      setAccounts([])
    } finally {
      setLoading(false)
    }
  }

  const loadRoles = async () => {
    try {
      const data = await staffAdminService.getRoles()
      const rolesArray = data?.$values || data || []
      const normalizedRoles = Array.isArray(rolesArray) ? rolesArray : []
      const enforcedRoles = [
        { id: -1, roleName: "Super Admin" },
        { id: -2, roleName: "Staff Admin" },
      ]
      const existingRoleNames = new Set(normalizedRoles.map((r) => r.roleName))
      const mergedRoles = [...normalizedRoles]
      enforcedRoles.forEach((role) => {
        if (!existingRoleNames.has(role.roleName)) {
          mergedRoles.push(role)
        }
      })
      setRoles(mergedRoles)
    } catch (err) {
      toast.error(`Error loading roles: ${err.message}`)
      setRoles([
        { id: 1, roleName: "Student" },
        { id: 2, roleName: "Engineer" },
        { id: 3, roleName: "Super Admin" },
        { id: 4, roleName: "Staff Admin" },
        { id: 26, roleName: "Board" },
      ])
    }
  }

  const loadClasses = async () => {
    try {
      const data = await staffAdminService.getClasses()
      const classesArray = data?.$values || data || []
      setClasses(Array.isArray(classesArray) ? classesArray : [])
    } catch (err) {
      toast.error(`Error loading classes: ${err.message}`)
      setClasses([])
    }
  }

  const loadTeams = async () => {
    try {
      const data = await staffAdminService.getAllTeams()
      const teamsArray = data?.$values || data || []
      setTeams(Array.isArray(teamsArray) ? teamsArray : [])
    } catch (err) {
      toast.error(`Error loading teams: ${err.message}`)
      setTeams([])
    }
  }

  const filteredAccounts = (accounts || []).filter((account) => {
    const name = (account?.fullNameEn || "").toString()
    const email = (account?.email || "").toString()
    const matchesSearch =
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole =
      !roleFilter || getAccountRoleForCompare(account) === normalizeForCompare(roleFilter)
    return matchesSearch && matchesRole
  })

  const filteredTeams = (teams || []).filter((team) => {
    const matchesSearch =
      team.teamName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (team.teamLeaderName &&
        team.teamLeaderName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (team.className && team.className.toLowerCase().includes(searchTerm.toLowerCase()))
    const cls = (classes || []).find((c) => c.id === (team.classId || team.ClassId))
    const teamGradeName = cls?.gradeName || cls?.GradeName || ""
    const matchesGrade =
      !teamGradeFilter || teamGradeName.toLowerCase() === teamGradeFilter.toLowerCase()
    return matchesSearch && matchesGrade
  })

  const handleDeleteAccount = async (id) => {
    if (id === currentUserId) {
      toast.error("You cannot delete your own account")
      setShowDeleteConfirm(null)
      return
    }

    try {
      setLoading(true)
      await staffAdminService.deleteAccount(id)
      setAccounts(accounts.filter((acc) => acc.id !== id))
      setShowDeleteConfirm(null)
      toast.success("Account deleted successfully")
    } catch (err) {
      toast.error(`Error deleting account: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteTeam = async (id) => {
    try {
      setLoading(true)
      const membersToDelete = (teamMembers || []).filter((tm) => tm.teamId === id)
      for (const m of membersToDelete) {
        try {
          await staffAdminService.deleteTeamMember(m.id)
        } catch (e) {}
      }
      await staffAdminService.deleteTeam(id)
      setTeams(teams.filter((team) => team.id !== id))
      if (teamMembers && teamMembers.length) {
        setTeamMembers(teamMembers.filter((tm) => tm.teamId !== id))
      }
      setShowDeleteConfirm(null)
      toast.success("Team deleted successfully")
    } catch (err) {
      toast.error(`Error deleting team: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectAccount = (accountId, checked) => {
    const newSelected = new Set(selectedAccounts)
    if (checked) {
      newSelected.add(accountId)
    } else {
      newSelected.delete(accountId)
    }
    setSelectedAccounts(newSelected)
  }

  const handleSelectTeam = (teamId, checked) => {
    const newSelected = new Set(selectedTeams)
    if (checked) {
      newSelected.add(teamId)
    } else {
      newSelected.delete(teamId)
    }
    setSelectedTeams(newSelected)
  }

  useEffect(() => {
    try {
      if (!selectAllAccountsRef.current) return
      const selectable = filteredAccounts.filter((acc) => acc.id !== currentUserId)
      const isPartial = selectedAccounts.size > 0 && selectedAccounts.size < selectable.length
      selectAllAccountsRef.current.indeterminate = isPartial
    } catch (_) {}
  }, [selectedAccounts, filteredAccounts, currentUserId])

  const handleSelectAllAccounts = (checked) => {
    if (checked) {
      const allIds = new Set(
        filteredAccounts.filter((acc) => acc.id !== currentUserId).map((acc) => acc.id)
      )
      setSelectedAccounts(allIds)
    } else {
      setSelectedAccounts(new Set())
    }
  }

  const handleSelectAllTeams = (checked) => {
    if (checked) {
      const allIds = new Set(filteredTeams.map((team) => team.id))
      setSelectedTeams(allIds)
    } else {
      setSelectedTeams(new Set())
    }
  }

  const handleBulkDeleteAccounts = async () => {
    try {
      setLoading(true)
      const selectedIds = Array.from(selectedAccounts).filter((id) => id !== currentUserId)
      let successCount = 0
      let errorCount = 0

      if (selectedAccounts.has(currentUserId)) {
        toast.warning(
          "You cannot delete your own account. It has been excluded from the deletion."
        )
      }

      for (const id of selectedIds) {
        try {
          await staffAdminService.deleteAccount(id)
          successCount++
        } catch (err) {
          errorCount++
        }
      }

      setAccounts(accounts.filter((acc) => !selectedAccounts.has(acc.id)))
      setSelectedAccounts(new Set())

      if (errorCount === 0) {
        toast.success(`${successCount} account(s) deleted successfully`)
      } else {
        toast.error(`${successCount} account(s) deleted, ${errorCount} failed`)
      }
    } catch (err) {
      toast.error(`Error in bulk delete: ${err.message}`)
    } finally {
      setLoading(false)
      setShowBulkDeleteConfirm(null)
    }
  }

  const handleBulkDeleteTeams = async () => {
    try {
      setLoading(true)
      const selectedIds = Array.from(selectedTeams)
      let successCount = 0
      let errorCount = 0

      for (const id of selectedIds) {
        try {
          const membersToDelete = (teamMembers || []).filter((tm) => tm.teamId === id)
          for (const m of membersToDelete) {
            try {
              await staffAdminService.deleteTeamMember(m.id)
            } catch (e) {}
          }
          await staffAdminService.deleteTeam(id)
          successCount++
        } catch (err) {
          errorCount++
        }
      }

      setTeams(teams.filter((team) => !selectedTeams.has(team.id)))
      if (teamMembers && teamMembers.length) {
        setTeamMembers(teamMembers.filter((tm) => !selectedTeams.has(tm.teamId)))
      }
      setSelectedTeams(new Set())

      if (errorCount === 0) {
        toast.success(`${successCount} team(s) deleted successfully`)
      } else {
        toast.error(`${successCount} team(s) deleted, ${errorCount} failed`)
      }
    } catch (err) {
      toast.error(`Error in bulk delete: ${err.message}`)
    } finally {
      setLoading(false)
      setShowBulkDeleteConfirm(null)
    }
  }

  const handleDeleteAllTeamsInGrade = async (gradeName) => {
    try {
      setLoading(true)
      const teamsInGrade = filteredTeams.filter((team) => {
        const cls = (classes || []).find((c) => c.id === (team.classId || team.ClassId))
        const teamGradeName = cls?.gradeName || cls?.GradeName || ""
        return teamGradeName.toLowerCase() === gradeName.toLowerCase()
      })

      let successCount = 0
      let errorCount = 0

      for (const team of teamsInGrade) {
        try {
          const membersToDelete = (teamMembers || []).filter((tm) => tm.teamId === team.id)
          for (const m of membersToDelete) {
            try {
              await staffAdminService.deleteTeamMember(m.id)
            } catch (e) {}
          }
          await staffAdminService.deleteTeam(team.id)
          successCount++
        } catch (err) {
          errorCount++
        }
      }

      setTeams(
        teams.filter((team) => {
          const cls = (classes || []).find((c) => c.id === (team.classId || team.ClassId))
          const teamGradeName = cls?.gradeName || cls?.GradeName || ""
          return teamGradeName.toLowerCase() !== gradeName.toLowerCase()
        })
      )

      if (teamMembers && teamMembers.length) {
        setTeamMembers(
          teamMembers.filter((tm) => {
            const team = teams.find((t) => t.id === tm.teamId)
            if (!team) return false
            const cls = (classes || []).find((c) => c.id === (team.classId || team.ClassId))
            const teamGradeName = cls?.gradeName || cls?.GradeName || ""
            return teamGradeName.toLowerCase() !== gradeName.toLowerCase()
          })
        )
      }

      if (errorCount === 0) {
        toast.success(`${successCount} team(s) deleted from ${gradeName}`)
      } else {
        toast.error(`${successCount} team(s) deleted from ${gradeName}, ${errorCount} failed`)
      }
    } catch (err) {
      toast.error(`Error deleting teams in grade: ${err.message}`)
    } finally {
      setLoading(false)
      setShowBulkDeleteConfirm(null)
    }
  }

  const handleSaveAccount = async (account) => {
    try {
      setLoading(true)
      if (account.id) {
        const updateData = {
          fullNameEn: account.name,
          fullNameAr: account.name,
          email: account.email,
          phone: account.phone || "",
          roleName: normalizeRoleName(account.role),
        }

        if (account.password && account.password.trim() !== "") {
          const passwordValidation = validatePasswordComplexity(account.password)
          if (!passwordValidation.isValid) {
            toast.error(`Password requirements: ${passwordValidation.errors.join(", ")}`)
            return
          }
          updateData.password = account.password
        }

        if (account.role === "Student" && account.classId) {
          updateData.classId = account.classId
        }

        await staffAdminService.updateAccount(account.id, updateData)
        setAccounts(accounts.map((acc) => (acc.id === account.id ? { ...acc, ...updateData } : acc)))
        toast.success("Account updated successfully")
      } else {
        if (!account.password || account.password.trim() === "") {
          toast.error("Password is required for new accounts")
          return
        }

        const passwordValidation = validatePasswordComplexity(account.password)
        if (!passwordValidation.isValid) {
          toast.error(`Password requirements: ${passwordValidation.errors.join(", ")}`)
          return
        }

        const createData = {
          FullNameEn: account.name,
          FullNameAr: account.name,
          Email: account.email,
          Password: account.password,
          Phone: account.phone || "",
          RoleName: normalizeRoleName(account.role) || "Staff Admin",
        }

        if (account.role === "Student" && account.classId) {
          createData.ClassId = account.classId
        }

        const newAccount = await staffAdminService.createSimpleAccount(createData)
        setAccounts([...accounts, newAccount.account])
        toast.success("Account created successfully")
      }
      setEditingAccount(null)
    } catch (err) {
      toast.error(`Error saving account: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveTeam = async (team) => {
    try {
      setLoading(true)
      if (team.id) {
        const updateData = {
          TeamName: team.name,
          ClassId: team.classId,
          SupervisorAccountId: null,
          TeamLeaderAccountId: team.teamLeaderAccountId,
        }
        await staffAdminService.updateTeam(team.id, updateData)
        await loadTeams()
        toast.success("Team updated successfully")
      } else {
        setTeams([...teams, { ...team, id: Date.now() }])
        toast.success("Team created successfully")
      }
      setEditingTeam(null)
    } catch (err) {
      toast.error(`Error saving team: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  return {
    activeSection,
    setActiveSection,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    editingAccount,
    setEditingAccount,
    editingTeam,
    setEditingTeam,
    showDeleteConfirm,
    setShowDeleteConfirm,
    assignLeaderFor,
    setAssignLeaderFor,
    availableTeamsByClass,
    setAvailableTeamsByClass,
    accounts,
    setAccounts,
    teams,
    setTeams,
    roles,
    setRoles,
    classes,
    setClasses,
    teamGradeFilter,
    setTeamGradeFilter,
    teamMembers,
    setTeamMembers,
    loading,
    setLoading,
    userRole,
    setUserRole,
    currentUserId,
    setCurrentUserId,
    selectedAccounts,
    setSelectedAccounts,
    selectedTeams,
    setSelectedTeams,
    showBulkDeleteConfirm,
    setShowBulkDeleteConfirm,
    showPassword,
    setShowPassword,
    selectAllAccountsRef,
    normalizeRoleName,
    loadTeamMembers,
    normalizeForCompare,
    getAccountRoleForCompare,
    checkUserRole,
    loadAccounts,
    loadRoles,
    loadClasses,
    loadTeams,
    filteredAccounts,
    filteredTeams,
    handleDeleteAccount,
    handleDeleteTeam,
    handleSelectAccount,
    handleSelectTeam,
    handleSelectAllAccounts,
    handleSelectAllTeams,
    handleBulkDeleteAccounts,
    handleBulkDeleteTeams,
    handleDeleteAllTeamsInGrade,
    handleSaveAccount,
    handleSaveTeam,
  }
}
