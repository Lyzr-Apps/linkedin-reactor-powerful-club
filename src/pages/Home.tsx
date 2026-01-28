import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import {
  LayoutGrid,
  Mail,
  UserX,
  Settings,
  CheckCircle,
  Clock,
  Send,
  Edit,
  X,
  UserPlus,
  TrendingUp,
  Filter,
  Download,
  AlertCircle,
  Loader2,
  Pause,
  Play,
  ThumbsUp,
  ChevronRight,
  Search,
  BarChart2,
  Calendar
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent IDs from workflow
const AGENT_IDS = {
  PROFILE_ENRICHMENT: '6979a24588953e3309db0dd1',
  EMAIL_PERSONALIZATION: '6979a25788953e3309db0de6',
  LEAD_PROCESSING_MANAGER: '6979a272a5d355f8aa4891b1',
  EMAIL_SENDER: '6979a292a5d355f8aa4891d3'
}

// TypeScript interfaces from actual test responses
interface ProfileData {
  full_name: string
  current_role: string
  company: string
  headline: string
  recent_activity: string[]
  engagement_type: string
  profile_url: string
}

interface EmailContent {
  subject_line: string
  greeting: string
  opening_paragraph: string
  value_proposition: string
  call_to_action: string
  signature: string
  full_email_body: string
}

interface LeadDraft {
  lead_id: string
  reactor_summary: {
    name: string
    role: string
    company: string
  }
  profile_enrichment_status: string
  email_generation_status: string
  aggregated_data: {
    profile_data: ProfileData
    email_content: EmailContent
  }
  ready_for_review: boolean
  next_action: string
  timestamp: string
  status: 'pending' | 'approved' | 'skipped' | 'blocked'
}

interface SentEmail {
  email_sent: boolean
  recipient: string
  subject: string
  sent_at: string
  message_id: string
  delivery_status: string
  error_message?: string
  contact_record_updated: boolean
  lead_id: string
}

interface Settings {
  dailyLimit: number
  cooldownPeriod: number
  autoRespectOptOut: boolean
  emailTemplate: string
}

type NavSection = 'dashboard' | 'review' | 'sent' | 'optouts' | 'settings'

// Sidebar navigation component
function Sidebar({ activeSection, onSectionChange }: { activeSection: NavSection; onSectionChange: (section: NavSection) => void }) {
  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutGrid },
    { id: 'review' as const, label: 'Review Queue', icon: Mail },
    { id: 'sent' as const, label: 'Sent Emails', icon: Send },
    { id: 'optouts' as const, label: 'Opt-Outs', icon: UserX },
    { id: 'settings' as const, label: 'Settings', icon: Settings }
  ]

  return (
    <div className="w-64 bg-slate-900 border-r border-slate-800 min-h-screen p-4">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-white mb-1">LinkedIn Engage</h1>
        <p className="text-sm text-slate-400">Cold Email Automation</p>
      </div>
      <nav className="space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onSectionChange(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeSection === item.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon size={18} />
              {item.label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

// Header component
function Header({ isPaused, onTogglePause, dailySentCount, dailyLimit }: {
  isPaused: boolean
  onTogglePause: () => void
  dailySentCount: number
  dailyLimit: number
}) {
  return (
    <div className="bg-white border-b border-slate-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-green-500"></div>
            <span className="text-sm text-slate-600">Connected to Gmail</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-green-500"></div>
            <span className="text-sm text-slate-600">LinkedIn Active</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">Daily Sends:</span>
            <span className={`text-sm font-bold ${dailySentCount >= dailyLimit ? 'text-red-600' : 'text-blue-600'}`}>
              {dailySentCount} / {dailyLimit}
            </span>
          </div>
          <Button
            variant={isPaused ? 'default' : 'outline'}
            size="sm"
            onClick={onTogglePause}
            className="gap-2"
          >
            {isPaused ? <Play size={16} /> : <Pause size={16} />}
            {isPaused ? 'Resume' : 'Pause'} Automation
          </Button>
        </div>
      </div>
    </div>
  )
}

// Dashboard component
function Dashboard({
  pendingDrafts,
  sentEmails,
  onViewQueue
}: {
  pendingDrafts: LeadDraft[]
  sentEmails: SentEmail[]
  onViewQueue: () => void
}) {
  const totalReactions = pendingDrafts.length + sentEmails.length
  const todaysSent = sentEmails.filter(e => {
    const sentDate = new Date(e.sent_at)
    const today = new Date()
    return sentDate.toDateString() === today.toDateString()
  }).length
  const conversionRate = sentEmails.length > 0 ? ((sentEmails.filter(e => e.email_sent).length / sentEmails.length) * 100).toFixed(1) : '0'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Dashboard</h2>
        <p className="text-slate-600">Overview of your LinkedIn engagement automation</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total Reactions</CardDescription>
            <CardTitle className="text-3xl text-blue-600">{totalReactions}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <ThumbsUp size={14} />
              <span>Detected this week</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Emails Sent Today</CardDescription>
            <CardTitle className="text-3xl text-green-600">{todaysSent}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Send size={14} />
              <span>Automated outreach</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Conversion Rate</CardDescription>
            <CardTitle className="text-3xl text-purple-600">{conversionRate}%</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <TrendingUp size={14} />
              <span>Successfully delivered</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Queue Size</CardDescription>
            <CardTitle className="text-3xl text-orange-600">{pendingDrafts.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Clock size={14} />
              <span>Pending review</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Activity</CardTitle>
            <CardDescription>Latest engagement actions</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64">
              <div className="space-y-3">
                {[...sentEmails].slice(0, 5).map((email, i) => (
                  <div key={i} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0">
                    <div className={`p-2 rounded-lg ${email.email_sent ? 'bg-green-100' : 'bg-red-100'}`}>
                      {email.email_sent ? <CheckCircle size={16} className="text-green-600" /> : <AlertCircle size={16} className="text-red-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{email.subject}</p>
                      <p className="text-xs text-slate-600 truncate">{email.recipient}</p>
                      <p className="text-xs text-slate-500">{new Date(email.sent_at).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
                {sentEmails.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-8">No activity yet</p>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
            <CardDescription>Manage your automation workflow</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={onViewQueue} className="w-full justify-start gap-2">
              <Mail size={16} />
              View Review Queue ({pendingDrafts.length})
            </Button>
            <div className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700">Daily Send Limit</span>
                <span className="text-sm text-slate-600">{todaysSent} / 50</span>
              </div>
              <Progress value={(todaysSent / 50) * 100} className="h-2" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Review Queue component
function ReviewQueue({
  drafts,
  onApprove,
  onEdit,
  onSkip,
  onBlock
}: {
  drafts: LeadDraft[]
  onApprove: (leadId: string) => void
  onEdit: (leadId: string, updatedEmail: EmailContent) => void
  onSkip: (leadId: string) => void
  onBlock: (leadId: string) => void
}) {
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [editedSubject, setEditedSubject] = useState('')
  const [editedBody, setEditedBody] = useState('')

  const pendingDrafts = drafts.filter(d => d.status === 'pending')
  const selectedDraft = pendingDrafts.find(d => d.lead_id === selectedDraftId) || pendingDrafts[0]

  useEffect(() => {
    if (selectedDraft && !selectedDraftId) {
      setSelectedDraftId(selectedDraft.lead_id)
    }
  }, [selectedDraft, selectedDraftId])

  useEffect(() => {
    if (selectedDraft && !editMode) {
      setEditedSubject(selectedDraft.aggregated_data.email_content.subject_line)
      setEditedBody(selectedDraft.aggregated_data.email_content.full_email_body)
    }
  }, [selectedDraft, editMode])

  const handleSaveEdit = () => {
    if (selectedDraft) {
      const updatedEmail: EmailContent = {
        ...selectedDraft.aggregated_data.email_content,
        subject_line: editedSubject,
        full_email_body: editedBody
      }
      onEdit(selectedDraft.lead_id, updatedEmail)
      setEditMode(false)
    }
  }

  if (pendingDrafts.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Mail size={48} className="mx-auto text-slate-400 mb-4" />
          <h3 className="text-lg font-semibold text-slate-700 mb-2">No Pending Drafts</h3>
          <p className="text-slate-600">All caught up! New drafts will appear here when reactions are detected.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-6 h-[calc(100vh-180px)]">
      <div className="col-span-1">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="text-lg">Pending Drafts</CardTitle>
            <CardDescription>{pendingDrafts.length} awaiting review</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-280px)]">
              <div className="space-y-1 px-4">
                {pendingDrafts.map((draft) => (
                  <button
                    key={draft.lead_id}
                    onClick={() => {
                      setSelectedDraftId(draft.lead_id)
                      setEditMode(false)
                    }}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedDraftId === draft.lead_id
                        ? 'bg-blue-50 border-2 border-blue-500'
                        : 'hover:bg-slate-50 border-2 border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-1">
                      <p className="font-semibold text-sm text-slate-900">
                        {draft.reactor_summary.name}
                      </p>
                      <Badge variant="secondary" className="text-xs">
                        {draft.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600 mb-1">
                      {draft.reactor_summary.role} at {draft.reactor_summary.company}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(draft.timestamp).toLocaleTimeString()}
                    </p>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {selectedDraft && (
        <div className="col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>{selectedDraft.reactor_summary.name}</CardTitle>
                  <CardDescription>
                    {selectedDraft.aggregated_data.profile_data.headline}
                  </CardDescription>
                </div>
                <Badge variant={selectedDraft.ready_for_review ? 'default' : 'secondary'}>
                  {selectedDraft.ready_for_review ? 'Ready' : 'Processing'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Role</p>
                  <p className="text-sm text-slate-900">{selectedDraft.aggregated_data.profile_data.current_role}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Company</p>
                  <p className="text-sm text-slate-900">{selectedDraft.aggregated_data.profile_data.company}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">Recent Activity</p>
                <div className="space-y-1">
                  {selectedDraft.aggregated_data.profile_data.recent_activity.map((activity, i) => (
                    <p key={i} className="text-xs text-slate-700 flex items-start gap-2">
                      <ChevronRight size={12} className="mt-0.5 text-blue-500 flex-shrink-0" />
                      <span>{activity}</span>
                    </p>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Email Preview</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => editMode ? handleSaveEdit() : setEditMode(true)}
                  className="gap-2"
                >
                  {editMode ? <CheckCircle size={14} /> : <Edit size={14} />}
                  {editMode ? 'Save' : 'Edit'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs text-slate-600">Subject</Label>
                {editMode ? (
                  <Input
                    value={editedSubject}
                    onChange={(e) => setEditedSubject(e.target.value)}
                    className="mt-1"
                  />
                ) : (
                  <p className="font-semibold text-slate-900 mt-1">{selectedDraft.aggregated_data.email_content.subject_line}</p>
                )}
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-slate-600">Email Body</Label>
                {editMode ? (
                  <Textarea
                    value={editedBody}
                    onChange={(e) => setEditedBody(e.target.value)}
                    rows={12}
                    className="mt-1 font-mono text-sm"
                  />
                ) : (
                  <div className="mt-2 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800">
                      {selectedDraft.aggregated_data.email_content.full_email_body}
                    </pre>
                  </div>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex gap-2">
              <Button
                onClick={() => onApprove(selectedDraft.lead_id)}
                className="flex-1 gap-2"
              >
                <CheckCircle size={16} />
                Approve & Send
              </Button>
              <Button
                variant="outline"
                onClick={() => onSkip(selectedDraft.lead_id)}
                className="gap-2"
              >
                Skip
              </Button>
              <Button
                variant="destructive"
                onClick={() => onBlock(selectedDraft.lead_id)}
                className="gap-2"
              >
                <UserX size={16} />
                Block
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  )
}

// Sent Emails component
function SentEmails({
  emails
}: {
  emails: SentEmail[]
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filteredEmails = emails.filter(email => {
    const matchesSearch = email.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         email.subject.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' ||
                         (statusFilter === 'sent' && email.email_sent) ||
                         (statusFilter === 'failed' && !email.email_sent)
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Sent Emails</h2>
        <p className="text-slate-600">History of automated email outreach</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by recipient or subject..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="gap-2">
              <Download size={16} />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Sent Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Message ID</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmails.map((email, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{email.recipient}</TableCell>
                  <TableCell className="max-w-xs truncate">{email.subject}</TableCell>
                  <TableCell>{new Date(email.sent_at).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={email.email_sent ? 'default' : 'destructive'}>
                      {email.delivery_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-500 font-mono">
                    {email.message_id || 'N/A'}
                  </TableCell>
                </TableRow>
              ))}
              {filteredEmails.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                    No emails found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

// Opt-Outs component
function OptOuts({
  optOutList,
  onRemove
}: {
  optOutList: string[]
  onRemove: (email: string) => void
}) {
  const [newEmail, setNewEmail] = useState('')

  const handleAdd = () => {
    if (newEmail && newEmail.includes('@')) {
      const current = localStorage.getItem('optOutList')
      const list = current ? JSON.parse(current) : []
      if (!list.includes(newEmail)) {
        list.push(newEmail)
        localStorage.setItem('optOutList', JSON.stringify(list))
        setNewEmail('')
        window.dispatchEvent(new Event('storage'))
      }
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Opt-Out List</h2>
        <p className="text-slate-600">Manage contacts who opted out of communications</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Add to Opt-Out List</CardTitle>
          <CardDescription>Manually add email addresses to suppress from automation</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="email@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
            <Button onClick={handleAdd}>
              <UserPlus size={16} className="mr-2" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Suppression List ({optOutList.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {optOutList.length > 0 ? (
            <div className="space-y-2">
              {optOutList.map((email, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-900">{email}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onRemove(email)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <X size={14} />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 text-center py-8">No opt-outs recorded</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Settings component
function SettingsPanel({
  settings,
  onSave
}: {
  settings: Settings
  onSave: (settings: Settings) => void
}) {
  const [localSettings, setLocalSettings] = useState<Settings>(settings)

  const handleSave = () => {
    onSave(localSettings)
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Settings</h2>
        <p className="text-slate-600">Configure automation parameters and email templates</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Volume Limits</CardTitle>
          <CardDescription>Control daily send volume to avoid spam flags</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Daily Send Limit</Label>
            <Input
              type="number"
              value={localSettings.dailyLimit}
              onChange={(e) => setLocalSettings(prev => ({ ...prev, dailyLimit: parseInt(e.target.value) || 50 }))}
              className="mt-1"
            />
            <p className="text-xs text-slate-500 mt-1">Maximum number of emails to send per day (default: 50)</p>
          </div>
          <div>
            <Label>Cooldown Period (minutes)</Label>
            <Input
              type="number"
              value={localSettings.cooldownPeriod}
              onChange={(e) => setLocalSettings(prev => ({ ...prev, cooldownPeriod: parseInt(e.target.value) || 5 }))}
              className="mt-1"
            />
            <p className="text-xs text-slate-500 mt-1">Time to wait between sending emails</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Email Template</CardTitle>
          <CardDescription>Customize the base template for personalized emails</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={localSettings.emailTemplate}
            onChange={(e) => setLocalSettings(prev => ({ ...prev, emailTemplate: e.target.value }))}
            rows={8}
            className="font-mono text-sm"
          />
          <p className="text-xs text-slate-500 mt-2">
            Available variables: {'{name}'}, {'{company}'}, {'{role}'}, {'{activity}'}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Opt-Out Settings</CardTitle>
          <CardDescription>Configure automatic opt-out handling</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm text-slate-900">Auto-respect opt-outs</p>
              <p className="text-xs text-slate-600">Automatically suppress contacts who unsubscribe</p>
            </div>
            <Switch
              checked={localSettings.autoRespectOptOut}
              onCheckedChange={(checked) => setLocalSettings(prev => ({ ...prev, autoRespectOptOut: checked }))}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} className="gap-2">
          <CheckCircle size={16} />
          Save Settings
        </Button>
      </div>
    </div>
  )
}

// Main component
export default function Home() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard')
  const [isPaused, setIsPaused] = useState(false)
  const [drafts, setDrafts] = useState<LeadDraft[]>([])
  const [sentEmails, setSentEmails] = useState<SentEmail[]>([])
  const [optOutList, setOptOutList] = useState<string[]>([])
  const [settings, setSettings] = useState<Settings>({
    dailyLimit: 50,
    cooldownPeriod: 5,
    autoRespectOptOut: true,
    emailTemplate: 'Hi {name},\n\nI noticed your recent activity on LinkedIn...'
  })
  const [isProcessing, setIsProcessing] = useState(false)
  const [showTriggerDialog, setShowTriggerDialog] = useState(false)

  // Load from localStorage
  useEffect(() => {
    const savedDrafts = localStorage.getItem('drafts')
    const savedSentEmails = localStorage.getItem('sentEmails')
    const savedOptOuts = localStorage.getItem('optOutList')
    const savedSettings = localStorage.getItem('settings')
    const savedPaused = localStorage.getItem('isPaused')

    if (savedDrafts) setDrafts(JSON.parse(savedDrafts))
    if (savedSentEmails) setSentEmails(JSON.parse(savedSentEmails))
    if (savedOptOuts) setOptOutList(JSON.parse(savedOptOuts))
    if (savedSettings) setSettings(JSON.parse(savedSettings))
    if (savedPaused) setIsPaused(JSON.parse(savedPaused))
  }, [])

  // Listen for storage changes
  useEffect(() => {
    const handleStorageChange = () => {
      const savedOptOuts = localStorage.getItem('optOutList')
      if (savedOptOuts) setOptOutList(JSON.parse(savedOptOuts))
    }
    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('drafts', JSON.stringify(drafts))
  }, [drafts])

  useEffect(() => {
    localStorage.setItem('sentEmails', JSON.stringify(sentEmails))
  }, [sentEmails])

  useEffect(() => {
    localStorage.setItem('isPaused', JSON.stringify(isPaused))
  }, [isPaused])

  const dailySentCount = sentEmails.filter(e => {
    const sentDate = new Date(e.sent_at)
    const today = new Date()
    return sentDate.toDateString() === today.toDateString()
  }).length

  const handleTriggerReaction = async () => {
    setIsProcessing(true)
    setShowTriggerDialog(false)

    try {
      // Call Lead Processing Manager to simulate a new reaction
      const result = await callAIAgent(
        'Process this request and coordinate sub-agents',
        AGENT_IDS.LEAD_PROCESSING_MANAGER
      )

      if (result.success && result.response.status === 'success') {
        const leadData = result.response.result
        const newDraft: LeadDraft = {
          lead_id: leadData.lead_id || `lead_${Date.now()}`,
          reactor_summary: leadData.reactor_summary,
          profile_enrichment_status: leadData.profile_enrichment_status,
          email_generation_status: leadData.email_generation_status,
          aggregated_data: leadData.aggregated_data,
          ready_for_review: leadData.ready_for_review,
          next_action: leadData.next_action,
          timestamp: new Date().toISOString(),
          status: 'pending'
        }

        setDrafts(prev => [newDraft, ...prev])
        setActiveSection('review')
      }
    } catch (error) {
      console.error('Failed to process reaction:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleApprove = async (leadId: string) => {
    const draft = drafts.find(d => d.lead_id === leadId)
    if (!draft) return

    setIsProcessing(true)

    try {
      // Extract email from profile or use a placeholder
      const recipientEmail = draft.aggregated_data.profile_data.profile_url.includes('@')
        ? draft.aggregated_data.profile_data.profile_url
        : `${draft.reactor_summary.name.toLowerCase().replace(/\s+/g, '.')}@${draft.reactor_summary.company.toLowerCase().replace(/\s+/g, '')}.com`

      // Call Email Sender Agent
      const result = await callAIAgent(
        JSON.stringify({
          recipient: recipientEmail,
          subject: draft.aggregated_data.email_content.subject_line,
          body: draft.aggregated_data.email_content.full_email_body
        }),
        AGENT_IDS.EMAIL_SENDER
      )

      if (result.success) {
        const emailResult = result.response.result
        const sentEmail: SentEmail = {
          email_sent: emailResult.email_sent || false,
          recipient: emailResult.recipient || recipientEmail,
          subject: emailResult.subject || draft.aggregated_data.email_content.subject_line,
          sent_at: emailResult.sent_at || new Date().toISOString(),
          message_id: emailResult.message_id || '',
          delivery_status: emailResult.delivery_status || 'failed',
          error_message: emailResult.error_message,
          contact_record_updated: emailResult.contact_record_updated || false,
          lead_id: leadId
        }

        setSentEmails(prev => [sentEmail, ...prev])
        setDrafts(prev => prev.map(d =>
          d.lead_id === leadId ? { ...d, status: 'approved' } : d
        ))
      }
    } catch (error) {
      console.error('Failed to send email:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleEdit = (leadId: string, updatedEmail: EmailContent) => {
    setDrafts(prev => prev.map(d =>
      d.lead_id === leadId
        ? {
            ...d,
            aggregated_data: {
              ...d.aggregated_data,
              email_content: updatedEmail
            }
          }
        : d
    ))
  }

  const handleSkip = (leadId: string) => {
    setDrafts(prev => prev.map(d =>
      d.lead_id === leadId ? { ...d, status: 'skipped' } : d
    ))
  }

  const handleBlock = (leadId: string) => {
    const draft = drafts.find(d => d.lead_id === leadId)
    if (draft) {
      const email = `${draft.reactor_summary.name.toLowerCase().replace(/\s+/g, '.')}@${draft.reactor_summary.company.toLowerCase().replace(/\s+/g, '')}.com`
      const current = localStorage.getItem('optOutList')
      const list = current ? JSON.parse(current) : []
      if (!list.includes(email)) {
        list.push(email)
        localStorage.setItem('optOutList', JSON.stringify(list))
        setOptOutList(list)
      }
      setDrafts(prev => prev.map(d =>
        d.lead_id === leadId ? { ...d, status: 'blocked' } : d
      ))
    }
  }

  const handleRemoveOptOut = (email: string) => {
    const updated = optOutList.filter(e => e !== email)
    localStorage.setItem('optOutList', JSON.stringify(updated))
    setOptOutList(updated)
  }

  const handleSaveSettings = (newSettings: Settings) => {
    setSettings(newSettings)
    localStorage.setItem('settings', JSON.stringify(newSettings))
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />

      <div className="flex-1 flex flex-col">
        <Header
          isPaused={isPaused}
          onTogglePause={() => setIsPaused(!isPaused)}
          dailySentCount={dailySentCount}
          dailyLimit={settings.dailyLimit}
        />

        <div className="flex-1 p-6">
          {activeSection === 'dashboard' && (
            <Dashboard
              pendingDrafts={drafts.filter(d => d.status === 'pending')}
              sentEmails={sentEmails}
              onViewQueue={() => setActiveSection('review')}
            />
          )}

          {activeSection === 'review' && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 mb-1">Review Queue</h2>
                  <p className="text-slate-600">Review and approve personalized email drafts</p>
                </div>
                <Button
                  onClick={() => setShowTriggerDialog(true)}
                  disabled={isProcessing}
                  className="gap-2"
                >
                  {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <ThumbsUp size={16} />}
                  Simulate Reaction
                </Button>
              </div>
              <ReviewQueue
                drafts={drafts}
                onApprove={handleApprove}
                onEdit={handleEdit}
                onSkip={handleSkip}
                onBlock={handleBlock}
              />
            </div>
          )}

          {activeSection === 'sent' && <SentEmails emails={sentEmails} />}

          {activeSection === 'optouts' && (
            <OptOuts optOutList={optOutList} onRemove={handleRemoveOptOut} />
          )}

          {activeSection === 'settings' && (
            <SettingsPanel settings={settings} onSave={handleSaveSettings} />
          )}
        </div>
      </div>

      <Dialog open={showTriggerDialog} onOpenChange={setShowTriggerDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Simulate LinkedIn Reaction</DialogTitle>
            <DialogDescription>
              This will call the Lead Processing Manager to generate a new draft email based on a simulated LinkedIn reaction.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-slate-600">
              The agent will:
            </p>
            <ul className="list-disc list-inside text-sm text-slate-600 mt-2 space-y-1">
              <li>Enrich the profile data</li>
              <li>Generate personalized email content</li>
              <li>Add to review queue</li>
            </ul>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTriggerDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleTriggerReaction} disabled={isProcessing}>
              {isProcessing ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
              Generate Draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
