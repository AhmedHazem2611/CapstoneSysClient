// Team endpoints resolve this name from Team.SupervisorAccountId.
export const getTeamSupervisors = (team) => {
  const id = team?.supervisorAccountId ?? team?.SupervisorAccountId
  if (!id) return []

  const fullName = team?.supervisorName || team?.SupervisorName || "Unknown Supervisor"
  return [{ id, fullName, name: fullName, role: "Capstone Supervisor" }]
}
