import { useEffect } from "react";
import { BarChart3, FileText, LogOut, Users, CalendarCheck, Shield, Menu, X } from "lucide-react";
import "./Sidebar.css";

const Sidebar = ({ currentPage, setCurrentPage, isOpen, setIsOpen, onLogout }) => {
  const handleNavClick = (page) => {
    setCurrentPage(page);
    if (window.innerWidth <= 768) {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (window.innerWidth <= 768 && isOpen) {
        const sidebar = document.querySelector('.sidebar');
        const hamburger = document.querySelector('.hamburger-menu');
        if (sidebar && !sidebar.contains(event.target) && !hamburger?.contains(event.target)) {
          setIsOpen(false);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, setIsOpen]);

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={() => setIsOpen(false)} />}

      <button
        type="button"
        className="hamburger-menu"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle sidebar"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      <div className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo">
            <img src={`${import.meta.env.BASE_URL}1732864917491%20(1).png`} className="logo-img" alt="Elsewedy Logo" />
            <div className="logo-text">
              <p>Elsewedy</p>
              <p>Dashboard</p>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div
            className={`nav-item ${currentPage === "dashboard" ? "active" : ""}`}
            onClick={() => handleNavClick("dashboard")}
          >
            <BarChart3 size={20} />
            <span>Dashboard</span>
          </div>

          <div
            className={`nav-item ${currentPage === "view-tasks" || currentPage === "team-profile" ? "active" : ""}`}
            onClick={() => handleNavClick("view-tasks")}
          >
            <Users size={20} />
            <span>Teams Overview</span>
          </div>

          <div
            className={`nav-item ${currentPage === "my-assigned-tasks" ? "active" : ""}`}
            onClick={() => handleNavClick("my-assigned-tasks")}
          >
            <CalendarCheck size={20} />
            <span>My Assigned Tasks</span>
          </div>

          <div
            className={`nav-item ${currentPage === "user-reports" ? "active" : ""}`}
            onClick={() => handleNavClick("user-reports")}
          >
            <FileText size={20} />
            <span>Users Reports</span>
          </div>

          <div
            className={`nav-item ${currentPage === "team-submissions" ? "active" : ""}`}
            onClick={() => handleNavClick("team-submissions")}
          >
            <FileText size={20} />
            <span>Teams Submissions</span>
          </div>

          <div
            className={`nav-item ${currentPage === "admin-tasks" ? "active" : ""}`}
            onClick={() => handleNavClick("admin-tasks")}
          >
            <Shield size={20} />
            <span>Task Management</span>
          </div>

          <div
            className={`nav-item ${currentPage === "super-admin" ? "active" : ""}`}
            onClick={() => handleNavClick("super-admin")}
          >
            <Shield size={20} />
            <span>Capstone Management</span>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="nav-item logout" onClick={onLogout}>
            <LogOut size={20} />
            <span>Log Out</span>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
