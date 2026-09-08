import { useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest } from '../lib/apiClient'

const REPORT_TYPES = {
  my: {
    endpoint: '/reports/line/my-report',
    printTitle: 'รายงานการดำเนินงานของเจ้าหน้าที่',
    tabLabel: 'รายงานของฉัน',
    typeLabel: 'รายงานของเจ้าหน้าที่',
  },
  all: {
    endpoint: '/reports/line/all-report',
    printTitle: 'รายงานสรุปการใช้งาน LINE Official Account',
    tabLabel: 'รายงานทั้งหมด',
    typeLabel: 'รายงานภาพรวมระบบ',
  },
}

const SATISFACTION_LEVELS = [
  { key: 'verySatisfied', label: 'มากที่สุด' },
  { key: 'satisfied', label: 'มาก' },
  { key: 'neutral', label: 'ปานกลาง' },
  { key: 'unsatisfied', label: 'น้อย' },
  { key: 'veryUnsatisfied', label: 'น้อยที่สุด' },
]

function getTodayDate() {
  return new Date().toISOString().slice(0, 10)
}

function getDefaultStartDate() {
  const date = new Date()
  date.setDate(date.getDate() - 30)
  return date.toISOString().slice(0, 10)
}

function formatDateTime(value) {
  if (!value) return '-'

  try {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  } catch {
    return value
  }
}

function formatNumber(value) {
  return new Intl.NumberFormat('th-TH').format(Number(value) || 0)
}

function formatScore(value) {
  if (value === null || value === undefined || value === '') return '-'
  const numberValue = Number(value)
  if (Number.isNaN(numberValue)) return '-'
  return numberValue.toFixed(numberValue % 1 === 0 ? 0 : 2)
}

async function reportRequest(path, currentUser, body = {}) {
  return apiRequest(path, {
    body,
    headers: {
      'x-dashboard-user-id': currentUser?.id || '',
    },
  })
}

function ReportTypeTabs({ activeType, canViewAll, onChange }) {
  const items = canViewAll ? ['my', 'all'] : ['my']

  return (
    <div className="no-print inline-flex w-full rounded-lg border border-slate-200 bg-white p-1 sm:w-auto">
      {items.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(type)}
          className={[
            'flex-1 rounded-md px-4 py-2 text-sm font-semibold transition sm:flex-none',
            activeType === type ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50',
          ].join(' ')}
        >
          {REPORT_TYPES[type].tabLabel}
        </button>
      ))}
    </div>
  )
}

function ReportFilter({
  filters,
  isLoading,
  onApply,
  onChange,
  onPrint,
  onReset,
}) {
  return (
    <form className="no-print page-panel p-4" onSubmit={onApply}>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <div>
          <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
            วันที่เริ่มต้น
          </label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(event) => onChange({ ...filters, startDate: event.target.value })}
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-500 focus:ring-4 focus:ring-slate-100"
          />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
            วันที่สิ้นสุด
          </label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(event) => onChange({ ...filters, endDate: event.target.value })}
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-500 focus:ring-4 focus:ring-slate-100"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:bg-slate-400"
          >
            {isLoading ? 'กำลังโหลด' : 'แสดงรายงาน'}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            ล้างค่า
          </button>
          <button
            type="button"
            onClick={onPrint}
            disabled={isLoading}
            className="rounded-lg border border-slate-900 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400"
          >
            Print / Save as PDF
          </button>
        </div>
      </div>
    </form>
  )
}

function ReportHeader({ currentUser, report, reportType }) {
  const config = REPORT_TYPES[reportType]
  const generatedBy = report?.generatedBy || currentUser
  const owner = report?.reportOwner
  const dateRange = report?.dateRange || {}

  return (
    <section className="report-header rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            LINE Official Account Report
          </div>
          <h2 className="mt-2 text-2xl font-bold text-slate-950">{config.printTitle}</h2>
          <div className="mt-2 text-sm text-slate-600">{config.typeLabel}</div>
        </div>
        <div className="grid grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-2 lg:min-w-[30rem]">
          <div>
            <span className="font-semibold text-slate-950">ช่วงวันที่:</span>{' '}
            {dateRange.startDate || '-'} ถึง {dateRange.endDate || '-'}
          </div>
          <div>
            <span className="font-semibold text-slate-950">ออกรายงานเมื่อ:</span>{' '}
            {formatDateTime(report?.generatedAt)}
          </div>
          <div>
            <span className="font-semibold text-slate-950">ออกรายงานโดย:</span>{' '}
            {generatedBy?.name || generatedBy?.username || '-'}
          </div>
          <div>
            <span className="font-semibold text-slate-950">รหัสผู้ใช้งาน:</span>{' '}
            {generatedBy?.id || '-'}
          </div>
          <div>
            <span className="font-semibold text-slate-950">ข้อมูลของ:</span>{' '}
            {owner?.name || owner?.username || 'ทั้งหมด'}
          </div>
        </div>
      </div>
    </section>
  )
}

function SummaryCards({ summary = {} }) {
  const satisfaction = summary.satisfaction || {}
  const cards = [
    { label: 'รายการทั้งหมด', value: summary.totalItems },
    { label: 'ผู้ใช้งาน LINE', value: summary.totalUsers },
    { label: 'ข้อความทั้งหมด', value: summary.totalMessages },
    { label: 'Action/การตอบกลับ', value: summary.totalActions },
    { label: 'ปิดงานแล้ว', value: summary.totalResolved },
    { label: 'รอดำเนินการ', value: summary.totalPending },
    { label: 'จำนวนแบบประเมินทั้งหมด', value: satisfaction.totalResponses },
    { label: 'คะแนนความพึงพอใจเฉลี่ย', value: formatScore(satisfaction.averageScore), raw: true },
    { label: 'ระดับที่พบมากที่สุด', value: satisfaction.mostCommonLevel || '-', raw: true },
    { label: 'ยังไม่มีการประเมิน', value: satisfaction.pendingEvaluation },
  ]

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map((card) => (
        <article key={card.label} className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-sm font-medium text-slate-500">{card.label}</div>
          <div className="mt-2 text-3xl font-bold text-slate-950">
            {card.raw ? card.value : formatNumber(card.value)}
          </div>
        </article>
      ))}
    </section>
  )
}

function SatisfactionSummary({ summary = {} }) {
  const satisfaction = summary.satisfaction || {}
  const levels = satisfaction.levels || {}

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3">
        <h3 className="font-semibold text-slate-950">สรุปความพึงพอใจ</h3>
        <p className="mt-1 text-sm text-slate-600">
          คะแนนเฉลี่ย {formatScore(satisfaction.averageScore)} จาก 5 จากแบบประเมิน{' '}
          {formatNumber(satisfaction.totalResponses)} รายการ
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {SATISFACTION_LEVELS.map((level) => (
          <div key={level.key} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
            <div className="text-xs font-semibold text-slate-500">{level.label}</div>
            <div className="mt-1 text-xl font-bold text-slate-950">
              {formatNumber(levels[level.key])}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function ReportTable({ details = [] }) {
  if (!details.length) {
    return <EmptyState />
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h3 className="font-semibold text-slate-950">ตารางรายละเอียด</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="report-table w-full min-w-[88rem] text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th className="px-3 py-3 text-left">วันที่</th>
              <th className="px-3 py-3 text-left">ประเภท</th>
              <th className="px-3 py-3 text-left">ผู้ใช้งาน</th>
              <th className="px-3 py-3 text-left">เจ้าหน้าที่</th>
              <th className="px-3 py-3 text-left">สถานะ</th>
              <th className="px-3 py-3 text-left">รายละเอียด</th>
              <th className="px-3 py-3 text-left">ความพึงพอใจ</th>
              <th className="px-3 py-3 text-left">คะแนน</th>
              <th className="px-3 py-3 text-left">ความคิดเห็น</th>
              <th className="px-3 py-3 text-left">วันที่ประเมิน</th>
            </tr>
          </thead>
          <tbody>
            {details.map((item) => {
              const satisfaction = item.satisfaction || {}
              const hasEvaluation = satisfaction.score !== null && satisfaction.score !== undefined

              return (
                <tr key={item.id} className="border-t border-slate-100 align-top">
                  <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                    {formatDateTime(item.createdAt)}
                  </td>
                  <td className="px-3 py-3 font-medium text-slate-900">{item.itemTypeLabel}</td>
                  <td className="px-3 py-3 text-slate-700">
                    <div>{item.displayName || '-'}</div>
                    <div className="break-all text-xs text-slate-500">{item.lineUserId || '-'}</div>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{item.assignedTo || '-'}</td>
                  <td className="px-3 py-3 text-slate-700">{item.status || '-'}</td>
                  <td className="px-3 py-3 text-slate-700">{item.message || '-'}</td>
                  <td className="px-3 py-3 text-slate-700">
                    {satisfaction.level || 'ยังไม่มีการประเมิน'}
                    {satisfaction.staffName ? (
                      <div className="mt-1 text-xs text-slate-500">
                        ประเมิน: {satisfaction.staffName}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {hasEvaluation ? formatScore(satisfaction.score) : '-'}
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {hasEvaluation ? satisfaction.comment || '-' : 'ยังไม่มีการประเมิน'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                    {formatDateTime(satisfaction.evaluatedAt)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LoadingState() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
      กำลังโหลดข้อมูลรายงาน
    </div>
  )
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
      ไม่พบข้อมูลในช่วงเวลาที่เลือก
    </div>
  )
}

function ErrorState({ message }) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700">
      {message || 'ไม่สามารถโหลดรายงานได้'}
    </div>
  )
}

function Pagination({ pagination, onChange }) {
  if (!pagination || pagination.exportAll || pagination.totalPages <= 1) {
    return null
  }

  return (
    <div className="no-print flex flex-wrap items-center justify-end gap-2 text-sm text-slate-600">
      <span>
        หน้า {pagination.page} จาก {pagination.totalPages} ({formatNumber(pagination.total)} รายการ)
      </span>
      <button
        type="button"
        disabled={pagination.page <= 1}
        onClick={() => onChange(pagination.page - 1)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 disabled:text-slate-300"
      >
        ก่อนหน้า
      </button>
      <button
        type="button"
        disabled={pagination.page >= pagination.totalPages}
        onClick={() => onChange(pagination.page + 1)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 disabled:text-slate-300"
      >
        ถัดไป
      </button>
    </div>
  )
}

function LineReportPage({ currentUser = {} }) {
  const canViewAll = Boolean(currentUser.id)
  const [reportType, setReportType] = useState('my')
  const [filters, setFilters] = useState({
    endDate: getTodayDate(),
    startDate: getDefaultStartDate(),
  })
  const [page, setPage] = useState(1)
  const [report, setReport] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const printTimerRef = useRef(null)

  const activeConfig = REPORT_TYPES[reportType]
  const requestBody = useMemo(
    () => ({
      endDate: filters.endDate,
      page,
      pageSize: 20,
      startDate: filters.startDate,
    }),
    [filters, page],
  )

  useEffect(() => {
    let isMounted = true

    async function loadReport() {
      setIsLoading(true)
      setErrorMessage('')

      try {
        const data = await reportRequest(activeConfig.endpoint, currentUser, requestBody)
        if (!isMounted) return
        setReport(data)
      } catch (error) {
        if (!isMounted) return
        setReport(null)
        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadReport()

    return () => {
      isMounted = false
    }
  }, [activeConfig.endpoint, currentUser, requestBody])

  useEffect(
    () => () => {
      if (printTimerRef.current) {
        window.clearTimeout(printTimerRef.current)
      }
    },
    [],
  )

  function handleApply(event) {
    event.preventDefault()
    setPage(1)
  }

  function handleReset() {
    setFilters({ endDate: '', startDate: '' })
    setPage(1)
  }

  async function handlePrint() {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const fullReport = await reportRequest(activeConfig.endpoint, currentUser, {
        ...filters,
        exportAll: true,
      })
      setReport(fullReport)
      printTimerRef.current = window.setTimeout(() => window.print(), 80)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
    }
  }

  function handleTypeChange(nextType) {
    setReportType(nextType)
    setPage(1)
  }

  return (
    <section className="report-page space-y-5">
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">
            LINE Dashboard / Report
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-950">รายงาน LINE Official Account</h1>
        </div>
        <ReportTypeTabs activeType={reportType} canViewAll={canViewAll} onChange={handleTypeChange} />
      </div>

      <ReportFilter
        filters={filters}
        isLoading={isLoading}
        onApply={handleApply}
        onChange={setFilters}
        onPrint={handlePrint}
        onReset={handleReset}
      />

      <div className="report-document space-y-5">
        <ReportHeader currentUser={currentUser} report={report} reportType={reportType} />
        {isLoading ? <LoadingState /> : null}
        {errorMessage ? <ErrorState message={errorMessage} /> : null}
        {!isLoading && !errorMessage && report ? (
          <>
            <SummaryCards summary={report.summary} />
            <SatisfactionSummary summary={report.summary} />
            <div className="no-print space-y-4">
              <ReportTable details={report.details} />
              <Pagination pagination={report.pagination} onChange={setPage} />
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}

export default LineReportPage
