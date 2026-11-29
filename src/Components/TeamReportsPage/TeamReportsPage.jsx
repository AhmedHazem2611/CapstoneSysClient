import { useEffect, useRef, useState } from 'react';
import { Download, ImageDown, SlidersHorizontal, ShieldCheck, Search, ArrowRight, RefreshCw, FileSpreadsheet, BarChart3, UserRoundSearch, ChevronDown } from 'lucide-react';
import { secureApi } from '../../utils/secureApiClient';
import { isCapstoneLead, isEngineer, isStudent } from '../../utils/roleUtils';
import {
  REPORT_COLUMNS,
  ENGINEER_REPORT_COLUMNS,
  LOGO_URL,
  displayValue,
  downloadBlob,
  createReportImage,
  buildReportPages,
  createPngZip,
  safeFileName,
} from './reportExport';
import './TeamReportsPage.css';

function dateInputValue(daysFromToday = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function MultiFilter({ label, options, value, onChange }) {
  const allIds = options.map(option => option.id);
  const allSelected = options.length > 0 && options.every(option => value.includes(option.id));
  return <details className="tr-multi">
    <summary>{label}<span>{value.length ? `${value.length} selected` : 'All'} ▾</span></summary>
    <div className="tr-options">
      <button type="button" onClick={() => onChange(allIds)} disabled={allSelected}>Select all</button>
      {options.map(option => <label key={option.id}><input type="checkbox" checked={value.includes(option.id)}
        onChange={() => onChange(value.includes(option.id) ? value.filter(id => id !== option.id) : [...value, option.id])} />{option.label}</label>)}
      {!options.length && <p>No options in your scope</p>}
    </div>
  </details>;
}

export default function TeamReportsPage({ user }) {
  const [reportType, setReportType] = useState('teams');
  const [options, setOptions] = useState({
    teams: { grades: [], classes: [], items: [] },
    engineers: { grades: [], classes: [], items: [] },
  });
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [startDate, setStartDate] = useState(() => dateInputValue(-7));
  const [endDate, setEndDate] = useState(() => dateInputValue());
  const [gradeIds, setGradeIds] = useState([]);
  const [classIds, setClassIds] = useState([]);
  const [excludedTeams, setExcludedTeams] = useState([]);
  const [excludedEngineers, setExcludedEngineers] = useState([]);
  const [search, setSearch] = useState('');
  const [teamColumns, setTeamColumns] = useState(REPORT_COLUMNS.map(([key]) => key));
  const [engineerColumns, setEngineerColumns] = useState(ENGINEER_REPORT_COLUMNS.map(([key]) => key));
  const [report, setReport] = useState(null);
  const [page, setPage] = useState(0);
  const [selectedImagePages, setSelectedImagePages] = useState([]);
  const [imageUrl, setImageUrl] = useState('');
  const revision = useRef(0);
  const capstoneLeadView = isCapstoneLead(user);
  const engineerView = isEngineer(user);
  const studentView = isStudent(user);
  const canViewTeamReports = capstoneLeadView || engineerView || studentView;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const requests = [secureApi.get('/team-reports/options')];
    if (capstoneLeadView) requests.push(secureApi.get('/engineer-follow-up-reports/options'));
    Promise.all(requests).then(([teamResponse, engineerResponse]) => {
      if (!active) return;
      const teamData = teamResponse.data || {};
      const engineerData = engineerResponse?.data || {};
      setOptions({
        teams: { grades: teamData.grades || [], classes: teamData.classes || [], items: teamData.teams || [] },
        engineers: { grades: engineerData.grades || [], classes: engineerData.classes || [], items: engineerData.engineers || [] },
      });
    }).catch(() => {
      if (active) setError('Unable to load your report access. Please try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; revision.current += 1; };
  }, [reload, capstoneLeadView]);

  useEffect(() => {
    if (!report?.rows.length) return;
    let active = true;
    let url;
    createReportImage(report.rows, report.request, page, report.generatedAt).then(blob => {
      if (active) { url = URL.createObjectURL(blob); setImageUrl(url); }
    }).catch(() => {
      if (active) setError('The branded image could not be rendered. Excel export is still available.');
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [report, page]);

  function invalidate() {
    revision.current += 1;
    setReport(null);
    setImageUrl('');
    setError('');
    setPage(0);
    setSelectedImagePages([]);
  }

  function change(setter, value) {
    invalidate();
    setter(value);
  }

  if (!canViewTeamReports) {
    return <main className="team-reports-page"><div className="tr-empty"><h3>Report access required</h3><p>This report page is available to Capstone Leads, Engineers, and Students.</p></div></main>;
  }

  const activeReportType = capstoneLeadView ? reportType : 'teams';
  const engineerReport = activeReportType === 'engineers';
  const activeOptions = options[activeReportType];
  const columnDefinitions = engineerReport ? ENGINEER_REPORT_COLUMNS : REPORT_COLUMNS;
  const columns = engineerReport ? engineerColumns : teamColumns;
  const setColumns = engineerReport ? setEngineerColumns : setTeamColumns;
  const excluded = engineerReport ? excludedEngineers : excludedTeams;
  const setExcluded = engineerReport ? setExcludedEngineers : setExcludedTeams;
  const entityId = item => engineerReport ? item.engineerId : item.teamId;
  const entityName = item => engineerReport ? item.engineerName : item.teamName;
  const entityPlural = engineerReport ? 'engineers' : 'teams';
  const entitySingular = engineerReport ? 'engineer' : 'team';

  const gradeOptions = activeOptions.grades.map(grade => ({ id: grade.gradeId, label: grade.gradeName }));
  const classOptions = activeOptions.classes.filter(item => !gradeIds.length || gradeIds.includes(item.gradeId))
    .map(item => ({ id: item.classId, label: item.className }));
  const inGrades = activeOptions.items.filter(item => !gradeIds.length || gradeIds.includes(item.gradeId));
  const filtered = inGrades.filter(item => !classIds.length || classIds.includes(item.classId));
  const visible = filtered.filter(item => `${entityName(item)} ${item.className} ${item.gradeName}`.toLowerCase().includes(search.toLowerCase()));
  const selected = filtered.filter(item => !excluded.includes(entityId(item)));
  const visibleIds = visible.map(entityId);
  const allVisibleSelected = visible.length > 0 && visible.every(item => !excluded.includes(entityId(item)));
  const validDates = startDate && endDate && endDate >= startDate;

  function changeReportType(value) {
    invalidate();
    setReportType(value);
    setSearch('');
  }

  function changeGrades(value) {
    invalidate();
    setGradeIds(value);
    setClassIds([]);
    setExcludedTeams([]);
    setExcludedEngineers([]);
  }

  function changeClasses(value) {
    invalidate();
    setClassIds(value);
    setExcludedTeams([]);
    setExcludedEngineers([]);
  }

  async function generate() {
    const version = revision.current;
    setBusy('preview');
    setError('');
    setReport(null);
    setImageUrl('');
    const request = {
      reportType: activeReportType,
      startDate,
      endDate,
      gradeIds,
      classIds,
      columns: columnDefinitions.map(([key]) => key).filter(key => columns.includes(key)),
      ...(engineerReport
        ? { engineerIds: selected.map(item => item.engineerId) }
        : { teamIds: selected.map(item => item.teamId) }),
    };
    const endpoint = engineerReport ? '/engineer-follow-up-reports/preview' : '/team-reports/preview';
    try {
      const { data } = await secureApi.post(endpoint, request, { timeout: 60000 });
      if (revision.current === version) {
        setPage(0);
        setSelectedImagePages([]);
        setReport({ type: activeReportType, rows: data, request, generatedAt: new Date().toISOString() });
      }
    } catch {
      if (revision.current === version) setError('Unable to generate this report. Refresh and check your access or connection.');
    } finally {
      setBusy('');
    }
  }

  async function exportExcel() {
    setBusy('excel');
    setError('');
    const engineerExport = report.type === 'engineers';
    const endpoint = engineerExport ? '/engineer-follow-up-reports/excel' : '/team-reports/excel';
    const name = engineerExport ? 'Engineer-Follow-Up' : 'Team-Report';
    try {
      const { data } = await secureApi.post(endpoint, report.request, { responseType: 'blob', timeout: 60000 });
      downloadBlob(data, `Elsewedy-${name}-${report.request.startDate}.xlsx`);
    } catch {
      setError('Excel export failed. Please try again.');
    } finally {
      setBusy('');
    }
  }

  async function exportImage() {
    setBusy('image');
    setError('');
    try {
      const blob = await createReportImage(report.rows, report.request, page, report.generatedAt);
      const name = report.type === 'engineers' ? 'Engineer-Follow-Up' : 'Team-Report';
      downloadBlob(blob, `Elsewedy-${name}-${safeFileName(pageGrade)}-${report.request.startDate}.png`);
    } catch {
      setError('Image export failed. Please try again.');
    } finally {
      setBusy('');
    }
  }

  async function exportSelectedImages() {
    setBusy('images');
    setError('');
    try {
      const files = [];
      const name = report.type === 'engineers' ? 'Engineer-Follow-Up' : 'Team-Report';
      for (const index of selectedImagePages) {
        const grade = reportPages[index][0]?.gradeName || `grade-${index + 1}`;
        files.push({
          name: `Elsewedy-${name}-${safeFileName(grade)}-${report.request.startDate}.png`,
          blob: await createReportImage(report.rows, report.request, index, report.generatedAt),
        });
      }
      downloadBlob(await createPngZip(files), `Elsewedy-${name}s-${report.request.startDate}.zip`);
    } catch {
      setError('The image package could not be created. Please try again.');
    } finally {
      setBusy('');
    }
  }

  const rows = report?.rows || [];
  const reportColumns = report?.type === 'engineers' ? ENGINEER_REPORT_COLUMNS : REPORT_COLUMNS;
  const activeColumns = reportColumns.filter(([key]) => report?.request.columns.includes(key));
  const reportPages = buildReportPages(rows);
  const pageCount = reportPages.length;
  const pageRows = reportPages[page] || [];
  const pageGrade = pageRows[0]?.gradeName || '';
  const actual = rows.reduce((sum, row) => sum + (row.actualTasks || 0), 0);
  const submitted = rows.reduce((sum, row) => sum + (row.submittedTasks || 0), 0);
  const engineerCreated = rows.reduce((sum, row) => sum + (row.engineerCreatedTasks || 0), 0);
  const approved = rows.reduce((sum, row) => sum + (row.approvedTasks || 0), 0);
  const metrics = report?.type === 'engineers'
    ? [['Engineers', rows.length], ['Created by engineers', engineerCreated], ['Submitted by students', submitted], ['Approved by engineers', approved]]
    : [['Teams', rows.length], ['Assigned tasks', actual], ['Submitted', submitted], ['Submission rate', actual ? `${(submitted * 100 / actual).toFixed(2)}%` : '—']];

  return <main className="team-reports-page">
    <header className="tr-heading"><div><div className="tr-eyebrow">CAPSTONE / REPORT CENTER</div><h1>{capstoneLeadView ? 'Reports' : 'Team Reports'}</h1><p>{capstoneLeadView ? 'Build a clear progress or engineer follow-up report. Ready to share.' : studentView ? 'Build a progress report for your team.' : 'Build progress reports for teams in your assigned classes.'}</p></div>
      <span className="tr-scope"><ShieldCheck size={17} />{capstoneLeadView ? 'Capstone Lead' : studentView ? 'Your team only' : 'Your assigned classes'}</span></header>
    {error && <div className="tr-error" role="alert">{error} {loading === false && <button onClick={() => setReload(value => value + 1)}>Retry</button>}</div>}
    {loading ? <div className="tr-empty" role="status">Loading your report workspace…</div> : <>
      <div className="tr-layout">
        <aside className="tr-controls">
          <div className="tr-section-heading"><SlidersHorizontal size={19} /><h2>Build your report</h2></div>
          <fieldset disabled={!!busy}>
            {capstoneLeadView && <><div className="tr-step">01 <span>Report type</span></div>
              <label className="tr-field tr-report-type"><span className="tr-report-type-label">Report Type</span>
                <span className="tr-report-type-control">
                  {engineerReport ? <UserRoundSearch size={17} /> : <BarChart3 size={17} />}
                  <select aria-label="Report Type" value={reportType} onChange={event => changeReportType(event.target.value)}>
                    <option value="teams">Teams Progress</option>
                    <option value="engineers">Engineers Follow-Up</option>
                  </select>
                  <ChevronDown className="tr-report-type-chevron" size={16} />
                </span>
                <small>{engineerReport ? 'Review engineers and every task applicable to their assigned classes.' : 'Review task submission progress for selected teams.'}</small>
              </label></>}
            <div className="tr-step">{capstoneLeadView ? '02' : '01'} <span>Reporting period</span></div>
            <p className="tr-hint">Filter by task creation date, inclusive.</p>
            <label className="tr-field">From<input type="date" max={endDate} value={startDate} onChange={event => change(setStartDate, event.target.value)} /></label>
            <label className="tr-field">Through<input type="date" min={startDate} value={endDate} onChange={event => change(setEndDate, event.target.value)} /></label>
            {!validDates && <p className="tr-validation">Choose a valid start and end date.</p>}
            <div className="tr-step">{capstoneLeadView ? '03' : '02'} <span>Choose your {entityPlural}</span></div>
            <p className="tr-flow-hint">Narrow the report in order: grade, class, then {entitySingular}.</p>
            <section className="tr-filter-group"><h3><span>1</span> Grade</h3><p>Choose one or more grades to narrow the class list.</p>
              <MultiFilter label="Choose grades" options={gradeOptions} value={gradeIds} onChange={changeGrades} />
            </section>
            <section className="tr-filter-group"><h3><span>2</span> Class</h3><p>Classes shown here belong to the selected grades.</p>
              <MultiFilter label="Choose classes" options={classOptions} value={classIds} onChange={changeClasses} />
            </section>
            <section className="tr-filter-group tr-team-group"><h3><span>3</span> {engineerReport ? 'Engineers' : 'Teams'}</h3>
              <p>{engineerReport ? 'Engineers shown here are assigned to the selected classes.' : 'Select individual teams, or keep every visible team selected.'}</p>
              <label className="tr-search"><Search size={16} /><input aria-label={`Search ${entityPlural}`} placeholder={`Find an ${entitySingular}…`} value={search} onChange={event => setSearch(event.target.value)} /></label>
              <div className="tr-selection-actions"><label><input type="checkbox" checked={allVisibleSelected} disabled={!visible.length}
                onChange={() => change(setExcluded, allVisibleSelected ? [...new Set([...excluded, ...visibleIds])] : excluded.filter(id => !visibleIds.includes(id)))} /> Select visible</label>
                <button type="button" onClick={() => change(setExcluded, filtered.map(entityId))}>Clear {entityPlural}</button></div>
              <div className="tr-team-list">{visible.map(item => <label key={entityId(item)}><input type="checkbox" checked={!excluded.includes(entityId(item))}
                onChange={() => change(setExcluded, excluded.includes(entityId(item)) ? excluded.filter(id => id !== entityId(item)) : [...excluded, entityId(item)])} />
                <span><strong>{entityName(item)}</strong><small>{item.gradeName} · {item.className}</small></span></label>)}
                {!visible.length && <p className="tr-hint">No {entityPlural} match the selected grade and class.</p>}</div>
              <div className="tr-selected-count">{selected.length} of {filtered.length} {entityPlural} selected{search && ' · search only filters this list'}</div>
            </section>
            <div className="tr-step">{capstoneLeadView ? '04' : '03'} <span>Choose report columns</span></div>
            <div className="tr-columns">{columnDefinitions.map(([key, label]) => <label key={key}><input type="checkbox" checked={columns.includes(key)}
              onChange={() => change(setColumns, columns.includes(key) ? columns.filter(column => column !== key) : [...columns, key])} />{label}</label>)}</div>
          </fieldset>
          <button className="tr-primary tr-generate" disabled={!!busy || !validDates || !selected.length || !columns.length} onClick={generate}>
            {busy === 'preview' ? <><RefreshCw size={17} />Generating…</> : <>Generate report <ArrowRight size={17} /></>}</button>
        </aside>
        <section className="tr-results" aria-label="Report preview" aria-busy={busy === 'preview'}>
          <div className="tr-export-bar"><div><h2>{engineerReport ? 'Engineers Follow-Up' : 'Teams Progress'} preview</h2><p>{report ? `${rows.length} ${report.type === 'engineers' ? 'engineers' : 'teams'} · ${report.request.startDate} to ${report.request.endDate}` : `Choose ${entityPlural}, then generate a report.`}</p></div></div>
          {!report ? <div className="tr-empty"><div className="tr-empty-icon"><FileSpreadsheet size={34} /></div><h3>Your next report starts here</h3><p>Select {entityPlural} and the details you need.<br />Preview your report before exporting.</p><span>EXCEL WORKBOOK · BRANDED PNG</span></div> : <>
            <div className="tr-metrics">{metrics.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
            <div className="tr-report-paper"><div className="tr-paper-heading"><img src={LOGO_URL} alt="Elsewedy" /><div><span>CAPSTONE PERFORMANCE · {pageGrade.toUpperCase()}</span><h3>{report.type === 'engineers' ? 'Engineer follow-up report' : 'Team submission report'}</h3></div></div>
              <div className="tr-table-wrap"><table className={report.type === 'engineers' ? 'tr-engineer-table' : ''}><thead><tr>{activeColumns.map(([key, label]) => <th key={key}>{label.split('\n').map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</th>)}</tr></thead>
                <tbody>{pageRows.map(row => <tr key={report.type === 'engineers' ? `${row.engineerId}:${row.classId}` : row.teamId}>{activeColumns.map(([key]) => <td key={key} className={key.endsWith('Percentage') ? 'tr-rate' : ''}>{displayValue(row, key)}{report.type === 'engineers' && key === 'approvalPercentage' && <small className="tr-rate-fraction">{row.approvedTasks || 0}/{row.submittedTasks || 0}</small>}</td>)}</tr>)}</tbody></table></div>
              {!rows.length && <p className="tr-hint">No records match this report.</p>}
              <p className="tr-footnote">{report.type === 'engineers'
                ? 'Total Tasks counts each unique task once for the class. Expected Submissions counts only the teams that actually receive each grade, class, team, or direct-student task. Submitted by Student includes submissions awaiting review plus submissions approved by an engineer. Approved by Engineer is included in Submitted by Student. Approved Rate by Engineer is Approved divided by Submitted.'
                : 'Latest submission per task. Submitted: statuses 10–13. Rejected: status 6, also included in not submitted. Teams with no tasks show “—” for their rate.'}</p>
            </div>
            {!!rows.length && <><div className="tr-image-toolbar"><div><h3>Branded image</h3><p>Download each page as a high-resolution PNG. Excel includes every selected {report.type === 'engineers' ? 'engineer' : 'team'}.</p></div>
              <label>Preview <select aria-label="Report page" value={page} onChange={event => { setImageUrl(''); setPage(Number(event.target.value)); }}>{reportPages.map((rowsForPage, index) => <option key={index} value={index}>{index + 1} of {pageCount} · {rowsForPage[0]?.gradeName}</option>)}</select></label></div>
              {pageCount > 1 && <div className="tr-page-picker"><span>Choose images for bulk download</span>{reportPages.map((rowsForPage, index) => <label key={index}><input type="checkbox" checked={selectedImagePages.includes(index)} onChange={() => setSelectedImagePages(current => current.includes(index) ? current.filter(item => item !== index) : [...current, index])} />{rowsForPage[0]?.gradeName}</label>)}</div>}
              {imageUrl ? <img className="tr-image-preview" src={imageUrl} alt={`Branded report preview, page ${page + 1}`} /> : <p role="status">Rendering branded preview…</p>}
              <div className="tr-export-actions tr-export-actions-bottom"><button className="tr-excel" disabled={!!busy} onClick={exportExcel}><FileSpreadsheet size={17} />{busy === 'excel' ? 'Exporting…' : 'Export Excel'}</button>
                <button disabled={!!busy || !imageUrl} onClick={exportImage}><ImageDown size={17} />{busy === 'image' ? 'Exporting PNG…' : `Download ${pageGrade || 'Report'} PNG`}</button>
                {selectedImagePages.length > 0 && <button disabled={!!busy} onClick={exportSelectedImages}><Download size={17} />{busy === 'images' ? 'Packaging…' : `Download ${selectedImagePages.length} selected PNG${selectedImagePages.length === 1 ? '' : 's'}`}</button>}</div></>}
          </>}
          <div className="tr-security-note"><Download size={15} />Exports include only teams within your authorized scope.</div>
        </section>
      </div>
    </>}
  </main>;
}
