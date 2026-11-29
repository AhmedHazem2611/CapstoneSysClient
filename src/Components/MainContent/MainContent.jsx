import React, { useState, useEffect } from "react"
import Header from "../Header/Header"
import EngineerDashboard from "../EngineerDashboard/EngineerDashboard"
import "./MainContent.css"

const MainContent = ({ currentStudentId, setCurrentPage, user = null }) => {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100)
    return () => clearTimeout(timer)
  }, [])

  return (
    <main className={`main-content ${isVisible ? "visible" : ""}`} role="main">
      <section className="header-section" aria-labelledby="main-header">
        <Header user={user} studentId={currentStudentId} />
      </section>

      <div className="content-grid">
        <div className="left-column" role="region" aria-label="Main dashboard content">
          <EngineerDashboard
            user={user}
            currentUserId={currentStudentId}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>
    </main>
  )
}

export default React.memo(MainContent)
