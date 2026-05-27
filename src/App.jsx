import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider, useToast } from './context/ToastContext'
import { SubscriptionProvider } from './context/SubscriptionContext'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import DashboardRightPanel from './components/RightPanel'
import ArticleDetail from './pages/ArticleDetail'
import SearchDiscovery from './pages/SearchDiscovery'
import ReportBuilder from './pages/ReportBuilder'
import Login from './pages/Login'
import { fetchArticles, addToReadingList, removeFromReadingList } from './lib/articles'
import { fetchTopics, createTopic } from './lib/topics'
import './index.css'

function DashboardLayout() {
  const { user } = useAuth()

  // Unified filter/sort descriptor
  // null = no filter | { type: string, value?: string }
  const [activeFilter,  setActiveFilter]  = useState(null)
  const [articles,      setArticles]      = useState([])
  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState(null)
  const [customTopics,  setCustomTopics]  = useState([])
  const { show: showToast } = useToast()

  const load = useCallback(() => {
    if (!user) return
    setLoading(true)
    fetchArticles(user.id)
      .then(data => { setArticles(data); setError(null) })
      .catch(err  => setError(err.message))
      .finally(()  => setLoading(false))
  }, [user])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!user) return
    fetchTopics(user.id).then(setCustomTopics).catch(() => {})
  }, [user])

  // Toggle filter: second click on same filter clears it
  function handleFilterChange(filter) {
    setActiveFilter(prev =>
      filter === null ? null
      : (prev?.type === filter.type && prev?.value === filter.value ? null : filter)
    )
  }

  async function handleAddTopic(name, color) {
    const topic = await createTopic(user.id, { name, color })
    setCustomTopics(prev => [...prev, topic])
  }

  async function handleBookmarkToggle(articleId, currentlyInList) {
    // Optimistic update + immediate toast
    setArticles(prev => prev.map(a =>
      a.id === articleId ? { ...a, inReadingList: !currentlyInList } : a
    ))
    showToast(currentlyInList ? 'Verwijderd uit Leeslijst' : 'Toegevoegd aan Leeslijst')
    try {
      if (currentlyInList) await removeFromReadingList(user.id, articleId)
      else                  await addToReadingList(user.id, articleId)
    } catch {
      // Rollback on error
      setArticles(prev => prev.map(a =>
        a.id === articleId ? { ...a, inReadingList: currentlyInList } : a
      ))
      showToast('Opslaan mislukt, probeer opnieuw', 'error')
    }
  }

  const counts = {
    markeringen: articles.filter(a => a.highlighted).length,
    notities:    articles.filter(a => a.hasNotes).length,
    leeslijst:   articles.filter(a => a.inReadingList).length,
    rapport:     articles.filter(a => a.inReport).length,
  }

  return (
    <div
      className="flex flex-col h-screen overflow-hidden mx-auto"
      style={{ maxWidth: '1440px', background: '#F8F7F4' }}
    >
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          activeFilter={activeFilter}
          onFilterChange={handleFilterChange}
          counts={counts}
          customTopics={customTopics}
          onAddTopic={handleAddTopic}
        />
        <Dashboard
          articles={articles}
          loading={loading}
          error={error}
          onReload={load}
          activeFilter={activeFilter}
          onBookmarkToggle={handleBookmarkToggle}
        />
        <DashboardRightPanel />
      </div>
    </div>
  )
}

function SearchLayout() {
  return (
    <div
      className="flex flex-col h-screen overflow-hidden mx-auto"
      style={{ maxWidth: '1440px', background: '#F8F7F4' }}
    >
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 overflow-hidden bg-white">
          <SearchDiscovery />
        </div>
      </div>
    </div>
  )
}

function ReportsLayout() {
  return (
    <div
      className="flex flex-col h-screen overflow-hidden mx-auto"
      style={{ maxWidth: '1440px', background: '#F8F7F4' }}
    >
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 overflow-hidden bg-white">
          <ReportBuilder />
        </div>
      </div>
    </div>
  )
}

function AppShell() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F8F7F4' }}>
        <div
          className="w-8 h-8 rounded-full border-2 animate-spin"
          style={{ borderColor: '#1B2A4A', borderTopColor: 'transparent' }}
        />
      </div>
    )
  }

  if (!user) return <Login />

  return (
    <Routes>
      <Route path="/"            element={<DashboardLayout />} />
      <Route path="/article/:id" element={<ArticleDetail />} />
      <Route path="/search"      element={<SearchLayout />} />
      <Route path="/reports"     element={<ReportsLayout />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <SubscriptionProvider>
            <AppShell />
          </SubscriptionProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
