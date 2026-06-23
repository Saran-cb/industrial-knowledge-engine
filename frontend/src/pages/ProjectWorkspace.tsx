import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Box, 
  Typography, 
  Tabs, 
  Tab, 
  Grid, 
  Card, 
  CardContent, 
  Button, 
  TextField, 
  IconButton, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow, 
  Paper, 
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  List,
  ListItem,
  ListItemText,
  Divider,
  Collapse,
  Alert,
  CircularProgress
} from '@mui/material';
import { 
  CloudUpload, 
  Delete, 
  Download, 
  KeyboardArrowDown, 
  KeyboardArrowUp, 
  Send,
  PostAdd,
  SmartToy,
  BugReport,
  FolderOpen
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

interface DocumentVersion {
  id: string;
  version_number: number;
  file_name: string;
  file_size: number;
  uploaded_at: string;
  uploader_name: string;
}

interface DocumentItem {
  id: string;
  title: string;
  category: string;
  latest_version: number;
  creator_name: string;
  created_at: string;
  versions: DocumentVersion[];
}

interface TroubleshootingRecord {
  id: string;
  title: string;
  description: string;
  root_cause: string;
  resolution: string;
  equipment_name: string;
  category: string;
  severity: string;
  created_at: string;
  creator_name: string;
}

// Collapsible Row for Document Version lists
const DocumentRow: React.FC<{ doc: DocumentItem, onDelete: (id: string) => void, onDownload: (id: string, verNum: number) => void }> = ({ doc, onDelete, onDownload }) => {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  
  return (
    <>
      <TableRow sx={{ '& > *': { borderBottom: 'unset' } }}>
        <TableCell>
          <IconButton size="small" onClick={() => setOpen(!open)} sx={{ color: '#00e5ff' }}>
            {open ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
          </IconButton>
        </TableCell>
        <TableCell component="th" scope="row" sx={{ color: '#e6f1ff', fontWeight: 600 }}>{doc.title}</TableCell>
        <TableCell sx={{ color: '#8892b0' }}><Chip label={doc.category} size="small" variant="outlined" color="primary" /></TableCell>
        <TableCell sx={{ color: '#8892b0' }}><Chip label={`v${doc.latest_version}`} size="small" color="primary" /></TableCell>
        <TableCell sx={{ color: '#8892b0' }}>{doc.creator_name}</TableCell>
        <TableCell sx={{ color: '#8892b0' }}>{new Date(doc.created_at).toLocaleDateString()}</TableCell>
        <TableCell align="right">
          <IconButton onClick={() => onDownload(doc.id, doc.latest_version)} sx={{ color: '#00e5ff' }}>
            <Download />
          </IconButton>
          {user?.role === 'Admin' && (
            <IconButton onClick={() => onDelete(doc.id)} sx={{ color: '#ff4081' }}>
              <Delete />
            </IconButton>
          )}
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={7}>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <Box sx={{ margin: 2, bgcolor: 'rgba(255, 255, 255, 0.02)', p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" gutterBottom component="div" sx={{ color: '#00e5ff', fontWeight: 600 }}>
                Version History
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: '#8892b0' }}>Version</TableCell>
                    <TableCell sx={{ color: '#8892b0' }}>Filename</TableCell>
                    <TableCell sx={{ color: '#8892b0' }}>Uploaded By</TableCell>
                    <TableCell sx={{ color: '#8892b0' }}>Uploaded At</TableCell>
                    <TableCell sx={{ color: '#8892b0' }}>Size (KB)</TableCell>
                    <TableCell align="right" sx={{ color: '#8892b0' }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {doc.versions.map((ver) => (
                    <TableRow key={ver.id}>
                      <TableCell sx={{ color: '#e6f1ff' }}>v{ver.version_number}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{ver.file_name}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{ver.uploader_name}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{new Date(ver.uploaded_at).toLocaleString()}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{(ver.file_size / 1024).toFixed(1)}</TableCell>
                      <TableCell align="right">
                        <Button 
                          size="small" 
                          startIcon={<Download />} 
                          onClick={() => onDownload(doc.id, ver.version_number)}
                          sx={{ color: '#00e5ff' }}
                        >
                          Download
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
};

// Helper function to render bold tags **text** inside React components
const parseBoldText = (text: string) => {
  const parts = text.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return <strong key={index} style={{ color: '#00e5ff', fontWeight: 600 }}>{part}</strong>;
    }
    return part;
  });
};

const ChatMessage: React.FC<{ text: string, onDownload: (docId: string, verNum: number) => void, onView: (docId: string, verNum: number) => void }> = ({ text, onDownload, onView }) => {
  // Check if the text contains a download link: [Download File](/api/v1/projects/documents/{docId}/download/{verNum})
  const downloadRegex = /\[Download File\]\((?:http:\/\/localhost:8000)?\/api\/v1\/projects\/documents\/([a-f0-9-]+)\/download\/(\d+)\)/i;
  const match = text.match(downloadRegex);
  
  let cleanText = text;
  let downloadButton = null;
  
  if (match) {
    const docId = match[1];
    const verNum = parseInt(match[2]);
    cleanText = text.replace(downloadRegex, '').replace(/🔗/g, '').trim();
    
    // Check if document is previewable in browser iframe (PDF, image, text are previewable, sheets/word/zips/macro files are not)
    const isPreviewable = !/\.(xlsx|xlsm|xls|docx|doc|pptx|ppt|zip|rar|7z)/i.test(text);
    
    downloadButton = (
      <Box sx={{ mt: 1.5, display: 'flex', gap: 1.5 }}>
        <Button 
          variant="contained" 
          startIcon={<Download />}
          onClick={() => onDownload(docId, verNum)}
          sx={{ 
            bgcolor: '#00e5ff', 
            color: '#0a192f',
            '&:hover': { bgcolor: '#00b8d4' },
            fontWeight: 600,
            textTransform: 'none',
            borderRadius: 2
          }}
        >
          Download Document
        </Button>
        {isPreviewable && (
          <Button 
            variant="outlined" 
            startIcon={<FolderOpen />}
            onClick={() => onView(docId, verNum)}
            sx={{ 
              color: '#00e5ff', 
              borderColor: '#00e5ff',
              '&:hover': { borderColor: '#00b8d4', bgcolor: 'rgba(0, 229, 255, 0.05)' },
              fontWeight: 600,
              textTransform: 'none',
              borderRadius: 2
            }}
          >
            View Drawing
          </Button>
        )}
      </Box>
    );
  }

  const lines = cleanText.split('\n');
  let insideTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];
  const elements: React.ReactNode[] = [];

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      insideTable = true;
      const cells = trimmed.split('|').map(c => c.trim()).filter((_, i, arr) => i > 0 && i < arr.length - 1);
      
      if (cells.every(c => c.startsWith('-'))) {
        return;
      }
      
      if (tableHeaders.length === 0) {
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      return;
    } else if (insideTable) {
      elements.push(
        <TableContainer component={Paper} key={`table-${idx}`} sx={{ my: 1.5, bgcolor: 'rgba(0, 0, 0, 0.2)', borderRadius: 2, overflow: 'auto', border: '1px solid rgba(255,255,255,0.05)' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {tableHeaders.map((h, i) => (
                  <TableCell key={i} sx={{ color: '#00e5ff', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {tableRows.map((row, rIdx) => (
                <TableRow key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <TableCell key={cIdx} sx={{ color: '#e6f1ff', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{cell}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      );
      insideTable = false;
      tableHeaders = [];
      tableRows = [];
    }

    if (trimmed.startsWith('###')) {
      const headingText = trimmed.replace('###', '').trim();
      elements.push(<Typography key={idx} variant="subtitle2" sx={{ color: '#00e5ff', fontWeight: 600, mt: 1, mb: 0.5 }}>{parseBoldText(headingText)}</Typography>);
    } else if (trimmed.startsWith('- **') || trimmed.startsWith('* **')) {
      const listText = trimmed.substring(2).trim();
      elements.push(<Typography key={idx} variant="body2" sx={{ color: '#e6f1ff', pl: 2, display: 'list-item', listStyleType: 'disc', mb: 0.5 }}>{parseBoldText(listText)}</Typography>);
    } else if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
      const listText = trimmed.substring(1).trim();
      elements.push(<Typography key={idx} variant="body2" sx={{ color: '#e6f1ff', pl: 2, display: 'list-item', listStyleType: 'disc', mb: 0.5 }}>{parseBoldText(listText)}</Typography>);
    } else if (trimmed) {
      elements.push(<Typography key={idx} variant="body2" sx={{ color: '#e6f1ff', mb: 0.5, lineHeight: 1.5 }}>{parseBoldText(trimmed)}</Typography>);
    } else {
      elements.push(<Box key={idx} sx={{ height: 6 }} />);
    }
  });

  if (insideTable) {
    elements.push(
      <TableContainer component={Paper} key="table-end" sx={{ my: 1.5, bgcolor: 'rgba(0, 0, 0, 0.2)', borderRadius: 2, overflow: 'auto', border: '1px solid rgba(255,255,255,0.05)' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {tableHeaders.map((h, i) => (
                <TableCell key={i} sx={{ color: '#00e5ff', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {tableRows.map((row, rIdx) => (
              <TableRow key={rIdx}>
                {row.map((cell, cIdx) => (
                  <TableCell key={cIdx} sx={{ color: '#e6f1ff', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{cell}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  return (
    <Box>
      {elements}
      {downloadButton}
    </Box>
  );
};

const ProjectWorkspace: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [tabIndex, setTabIndex] = useState(0);
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(true);

  // File Preview Modal State
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');

  // Docs state
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Manual');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Troubleshooting state
  const [troubleshoots, setTroubleshoots] = useState<TroubleshootingRecord[]>([]);
  const [troubleOpen, setTroubleOpen] = useState(false);
  const [trTitle, setTrTitle] = useState('');
  const [trDesc, setTrDesc] = useState('');
  const [trCause, setTrCause] = useState('');
  const [trResolution, setTrResolution] = useState('');
  const [trEquipment, setTrEquipment] = useState('');
  const [trCategory, setTrCategory] = useState('');
  const [trSeverity, setTrSeverity] = useState('Medium');

  // Notes state
  interface NoteItem {
    id: string;
    project_id: string;
    title: string;
    content: string;
    created_by: string;
    created_at: string;
    updated_at: string;
    creator_name?: string;
  }
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // AI Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ sender: 'user' | 'ai', text: string, sources?: any[] }>>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const canEdit = user?.role === 'Admin' || user?.role === 'Engineer';

  const loadData = async () => {
    try {
      const projRes = await api.get(`/projects/${projectId}`);
      setProjectName(projRes.data.name);

      const docsRes = await api.get(`/projects/${projectId}/documents`);
      setDocuments(docsRes.data);

      const troubleRes = await api.get(`/projects/${projectId}/troubleshooting`);
      setTroubleshoots(troubleRes.data);

      const notesRes = await api.get(`/projects/${projectId}/notes`);
      setNotes(notesRes.data);
    } catch (err) {
      console.error(err);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [projectId]);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, chatLoading]);

  // Document actions
  const handleDocDownload = (docId: string, verNum: number) => {
    window.open(`http://localhost:8000/api/v1/projects/documents/${docId}/download/${verNum}?token=${localStorage.getItem('token')}`, '_blank');
  };

  const handleDocPreview = (docId: string, verNum: number) => {
    const token = localStorage.getItem('token');
    const url = `http://localhost:8000/api/v1/projects/documents/${docId}/download/${verNum}?token=${token}&inline=true`;
    
    // Find doc title
    const foundDoc = documents.find(d => d.id === docId);
    const title = foundDoc ? foundDoc.title : "Document Preview";
    
    setPreviewUrl(url);
    setPreviewTitle(title);
    setPreviewOpen(true);
  };

  const handleDocDelete = async (docId: string) => {
    if (confirm("Are you sure you want to delete this document and all its versions?")) {
      try {
        await api.delete(`/projects/documents/${docId}`);
        loadData();
      } catch (err) {
        console.error("Delete error:", err);
      }
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('title', uploadTitle);
    formData.append('category', uploadCategory);
    formData.append('file', uploadFile);

    try {
      await api.post(`/projects/${projectId}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadOpen(false);
      setUploadTitle('');
      setUploadFile(null);
      loadData();
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDragLeave = () => {
    setIsDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setUploadFile(file);
      if (!uploadTitle) {
        // Remove file extension for default title
        setUploadTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  // Troubleshooting actions
  const handleTroubleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/projects/${projectId}/troubleshooting`, {
        title: trTitle,
        description: trDesc,
        root_cause: trCause,
        resolution: trResolution,
        equipment_name: trEquipment,
        category: trCategory,
        severity: trSeverity
      });
      setTroubleOpen(false);
      setTrTitle('');
      setTrDesc('');
      setTrCause('');
      setTrResolution('');
      setTrEquipment('');
      setTrCategory('');
      loadData();
    } catch (err) {
      console.error("Troubleshoot save error:", err);
    }
  };

  // Notes actions
  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingNoteId) {
        await api.put(`/projects/notes/${editingNoteId}`, {
          title: noteTitle,
          content: noteContent
        });
      } else {
        await api.post(`/projects/${projectId}/notes`, {
          title: noteTitle,
          content: noteContent
        });
      }
      setNotesOpen(false);
      setNoteTitle('');
      setNoteContent('');
      setEditingNoteId(null);
      loadData();
    } catch (err) {
      console.error("Note save error:", err);
    }
  };

  const handleEditNoteClick = (note: NoteItem) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNotesOpen(true);
  };

  const handleDeleteNote = async (noteId: string) => {
    if (confirm("Are you sure you want to delete this note?")) {
      try {
        await api.delete(`/projects/notes/${noteId}`);
        loadData();
      } catch (err) {
        console.error("Delete note error:", err);
      }
    }
  };

  // Chat actions
  const handleSendChat = async (overrideQuery?: string) => {
    const query = overrideQuery || chatInput;
    if (!query || !query.trim()) return;

    setChatHistory(prev => [...prev, { sender: 'user', text: query }]);
    if (!overrideQuery) setChatInput('');
    setChatLoading(true);

    try {
      const response = await api.get(`/search/project/${projectId}?query=${encodeURIComponent(query)}`);
      setChatHistory(prev => [...prev, { 
        sender: 'ai', 
        text: response.data.answer,
        sources: response.data.sources
      }]);
    } catch (err) {
      console.error(err);
      setChatHistory(prev => [...prev, { sender: 'ai', text: 'Error executing search. Please verify backend state.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 1 }}>
      <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, color: '#e6f1ff', mb: 1 }}>
        {projectName}
      </Typography>
      <Typography variant="body2" sx={{ color: '#8892b0', mb: 4 }}>
        Project Workspace Partition
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'rgba(255, 255, 255, 0.1)', mb: 3 }}>
        <Tabs value={tabIndex} onChange={(e, val) => setTabIndex(val)} textColor="primary" indicatorColor="primary">
          <Tab icon={<FolderOpen />} iconPosition="start" label="Documents" />
          <Tab icon={<BugReport />} iconPosition="start" label="Troubleshooting Log" />
          <Tab icon={<PostAdd />} iconPosition="start" label="Notes" />
          <Tab icon={<SmartToy />} iconPosition="start" label="AI Assistant" />
        </Tabs>
      </Box>

      {/* DOCUMENTS TAB */}
      {tabIndex === 0 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
            <Typography variant="h6" sx={{ color: '#e6f1ff' }}>Project Repository Documents</Typography>
            {canEdit && (
              <Button variant="contained" startIcon={<CloudUpload />} onClick={() => setUploadOpen(true)}>
                Upload File / Drawing
              </Button>
            )}
          </Box>
          <TableContainer component={Paper} sx={{ bgcolor: 'rgba(17, 34, 64, 0.4)', borderRadius: 3 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell />
                  <TableCell sx={{ color: '#8892b0' }}>Document Title</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Category</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Current Version</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Author</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Created Date</TableCell>
                  <TableCell align="right" sx={{ color: '#8892b0' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {documents.map((doc) => (
                  <DocumentRow key={doc.id} doc={doc} onDelete={handleDocDelete} onDownload={handleDocDownload} />
                ))}
                {documents.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ color: '#8892b0', py: 6 }}>
                      No documents available. Upload project drawings or manuals to index them.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {/* TROUBLESHOOTING TAB */}
      {tabIndex === 1 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
            <Typography variant="h6" sx={{ color: '#e6f1ff' }}>Troubleshooting Records</Typography>
            {canEdit && (
              <Button variant="contained" startIcon={<PostAdd />} onClick={() => setTroubleOpen(true)}>
                Create Record
              </Button>
            )}
          </Box>
          <Grid container spacing={3}>
            {troubleshoots.map((record) => (
              <Grid item xs={12} md={6} key={record.id}>
                <Card sx={{ bgcolor: 'rgba(17, 34, 64, 0.6)', borderLeft: `5px solid ${record.severity === 'Critical' ? '#ff4081' : '#00e5ff'}` }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                      <Typography variant="h6" sx={{ color: '#e6f1ff', fontWeight: 600 }}>{record.title}</Typography>
                      <Chip label={record.severity} color={record.severity === 'Critical' || record.severity === 'High' ? 'secondary' : 'default'} size="small" />
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" sx={{ color: '#8892b0', display: 'block' }}>Equipment: <strong>{record.equipment_name}</strong> | Category: <strong>{record.category}</strong></Typography>
                    </Box>
                    <Typography variant="body2" sx={{ color: '#e6f1ff', mb: 2 }}><strong>Description:</strong> {record.description}</Typography>
                    <Typography variant="body2" sx={{ color: '#8892b0', mb: 2 }}><strong>Root Cause:</strong> {record.root_cause}</Typography>
                    <Paper sx={{ p: 1.5, bgcolor: 'rgba(0, 229, 255, 0.05)', border: '1px solid rgba(0, 229, 255, 0.1)' }}>
                      <Typography variant="body2" sx={{ color: '#00e5ff' }}><strong>Resolution:</strong> {record.resolution}</Typography>
                    </Paper>
                    <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.05)' }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8892b0' }}>Resolved by: {record.creator_name}</Typography>
                      <Typography variant="caption" sx={{ color: '#8892b0' }}>{new Date(record.created_at).toLocaleDateString()}</Typography>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
            {troubleshoots.length === 0 && (
              <Grid item xs={12}>
                <Box sx={{ py: 6, display: 'flex', justifyContent: 'center', color: '#8892b0' }}>
                  No troubleshooting records logged for this project yet.
                </Box>
              </Grid>
            )}
          </Grid>
        </Box>
      )}

      {/* NOTES TAB */}
      {tabIndex === 2 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
            <Typography variant="h6" sx={{ color: '#e6f1ff' }}>Project Notepad / Manual entries</Typography>
            {canEdit && (
              <Button variant="contained" startIcon={<PostAdd />} onClick={() => {
                setEditingNoteId(null);
                setNoteTitle('');
                setNoteContent('');
                setNotesOpen(true);
              }}>
                Create Note
              </Button>
            )}
          </Box>
          <Grid container spacing={3}>
            {notes.map((note) => (
              <Grid item xs={12} md={4} key={note.id}>
                <Card sx={{ bgcolor: 'rgba(17, 34, 64, 0.6)', borderLeft: '5px solid #00e5ff', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" sx={{ color: '#e6f1ff', fontWeight: 600, mb: 1 }}>{note.title}</Typography>
                    <Typography variant="body2" sx={{ color: '#8892b0', mb: 2, whiteSpace: 'pre-line' }}>
                      {note.content.length > 150 ? note.content.substring(0, 150) + "..." : note.content}
                    </Typography>
                  </CardContent>
                  <Divider sx={{ borderColor: 'rgba(255,255,255,0.05)' }} />
                  <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ color: '#8892b0' }}>
                      By: {note.creator_name || 'System'} | {new Date(note.created_at).toLocaleDateString()}
                    </Typography>
                    <Box>
                      <Button size="small" onClick={() => handleEditNoteClick(note)} sx={{ color: '#00e5ff', textTransform: 'none' }}>
                        Edit
                      </Button>
                      {user?.role === 'Admin' && (
                        <Button size="small" onClick={() => handleDeleteNote(note.id)} sx={{ color: '#ff4081', textTransform: 'none' }}>
                          Delete
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Card>
              </Grid>
            ))}
            {notes.length === 0 && (
              <Grid item xs={12}>
                <Box sx={{ py: 6, display: 'flex', justifyContent: 'center', color: '#8892b0' }}>
                  No notepad notes saved for this project yet.
                </Box>
              </Grid>
            )}
          </Grid>
        </Box>
      )}

      {/* AI ASSISTANT TAB */}
      {tabIndex === 3 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '60vh', bgcolor: 'rgba(17, 34, 64, 0.4)', borderRadius: 4, overflow: 'hidden' }}>
          <Box sx={{ flexGrow: 1, p: 3, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {chatHistory.length === 0 && (
              <Box sx={{ m: 'auto', textAlign: 'center', maxWidth: 450 }}>
                <SmartToy sx={{ fontSize: 50, color: '#00e5ff', mb: 2 }} />
                <Typography variant="h6" sx={{ color: '#e6f1ff', mb: 1 }}>Project RAG Assistant</Typography>
                <Typography variant="body2" sx={{ color: '#8892b0', mb: 3 }}>
                  Ask engineering questions. The engine will retrieve context from uploaded drawings, SOPs, manuals, notepad entries, and troubleshooting histories.
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
                  <Button variant="outlined" size="small" onClick={() => handleSendChat("How was the converter issue resolved?")}>How was the converter issue resolved?</Button>
                  <Button variant="outlined" size="small" onClick={() => handleSendChat("Show latest architecture drawing.")}>Show latest architecture drawing.</Button>
                  <Button variant="outlined" size="small" onClick={() => handleSendChat("Show all VFD-related issues.")}>Show all VFD-related issues.</Button>
                </Box>
              </Box>
            )}
            
            {chatHistory.map((chat, idx) => (
              <Box key={idx} sx={{ display: 'flex', justifyContent: chat.sender === 'user' ? 'flex-end' : 'flex-start' }}>
                <Box 
                  sx={{ 
                    maxWidth: '70%', 
                    p: 2, 
                    borderRadius: 3, 
                    bgcolor: chat.sender === 'user' ? '#00e5ff' : 'rgba(255, 255, 255, 0.05)',
                    color: chat.sender === 'user' ? '#0a192f' : '#e6f1ff'
                  }}
                >
                  {chat.sender === 'user' ? (
                    <Typography variant="body1" style={{ whiteSpace: 'pre-line' }}>{chat.text}</Typography>
                  ) : (
                    <ChatMessage text={chat.text} onDownload={handleDocDownload} onView={handleDocPreview} />
                  )}
                  {chat.sources && chat.sources.length > 0 && (
                    <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
                      <Typography variant="caption" sx={{ color: '#8892b0', display: 'block', mb: 0.5 }}>Retrieved context sources:</Typography>
                      {chat.sources.map((src: any, sIdx: number) => (
                        <Chip 
                          key={sIdx} 
                          size="small" 
                          label={`${src.type === 'document' ? 'Doc' : (src.type === 'note' ? 'Note' : 'Trouble')}: ${src.title} (Relevance: ${(src.relevance * 100).toFixed(0)}%)`} 
                          sx={{ mr: 0.5, mb: 0.5, fontSize: '0.7rem' }} 
                        />
                      ))}
                    </Box>
                  )}
                </Box>
              </Box>
            ))}
            
            {chatLoading && (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <CircularProgress size={20} color="primary" />
                <Typography variant="caption" sx={{ color: '#8892b0' }}>Searching project vector base & synthesizing RAG response...</Typography>
              </Box>
            )}
            <div ref={chatBottomRef} />
          </Box>

          <Box sx={{ p: 2, borderTop: '1px solid rgba(255, 255, 255, 0.05)', display: 'flex', gap: 1 }}>
            <TextField
              placeholder="Ask the project knowledge database..."
              fullWidth
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } } }}
            />
            <IconButton color="primary" onClick={() => handleSendChat()} sx={{ bgcolor: 'rgba(0, 229, 255, 0.1)' }}>
              <Send />
            </IconButton>
          </Box>
        </Box>
      )}

      {/* DOCUMENT UPLOAD MODAL */}
      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} PaperProps={{ sx: { bgcolor: '#112240', color: '#e6f1ff', width: '500px', borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Upload Workspace Document</DialogTitle>
        <form onSubmit={handleUploadSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Document Title"
              fullWidth
              required
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <FormControl fullWidth>
              <InputLabel sx={{ color: '#8892b0' }}>Category</InputLabel>
              <Select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                sx={{ color: '#e6f1ff' }}
              >
                <MenuItem value="Drawing">Architecture Drawing</MenuItem>
                <MenuItem value="SOP">SOP</MenuItem>
                <MenuItem value="Manual">Manual</MenuItem>
                <MenuItem value="Report">Report</MenuItem>
                <MenuItem value="Notes">Meeting Notes</MenuItem>
              </Select>
            </FormControl>

            {/* DRAG AND DROP BOX */}
            <Box
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              sx={{
                border: '2px dashed',
                borderColor: isDragOver ? '#00e5ff' : 'rgba(255, 255, 255, 0.1)',
                borderRadius: 2,
                p: 4,
                textAlign: 'center',
                cursor: 'pointer',
                bgcolor: isDragOver ? 'rgba(0, 229, 255, 0.05)' : 'transparent',
                transition: 'all 0.2s'
              }}
              onClick={() => document.getElementById('file-upload-input')?.click()}
            >
              <CloudUpload sx={{ fontSize: 48, color: '#8892b0', mb: 1 }} />
              <Typography variant="body2" sx={{ color: '#e6f1ff' }}>
                Drag and drop your file here, or click to browse
              </Typography>
              <Typography variant="caption" sx={{ color: '#8892b0', display: 'block', mt: 1 }}>
                Supports PDF, DOCX, XLSX, PPTX, CAD, PNG, JPG, ZIP
              </Typography>
              <input
                id="file-upload-input"
                type="file"
                hidden
                onChange={(e) => e.target.files && setUploadFile(e.target.files[0])}
              />
            </Box>

            {uploadFile && (
              <Alert severity="info" icon={false}>
                Selected File: <strong>{uploadFile.name}</strong> ({(uploadFile.size / 1024).toFixed(1)} KB)
              </Alert>
            )}
          </DialogContent>
          <DialogActions sx={{ p: 3 }}>
            <Button onClick={() => setUploadOpen(false)} sx={{ color: '#8892b0' }}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={uploading || !uploadFile}>
              {uploading ? 'Processing Index...' : 'Upload & Parse'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* TROUBLESHOOTING CREATION MODAL */}
      <Dialog open={troubleOpen} onClose={() => setTroubleOpen(false)} PaperProps={{ sx: { bgcolor: '#112240', color: '#e6f1ff', borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Create Troubleshooting Log Record</DialogTitle>
        <form onSubmit={handleTroubleSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '450px' }}>
            <TextField
              label="Issue Title"
              fullWidth
              required
              value={trTitle}
              onChange={(e) => setTrTitle(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <TextField
              label="Equipment Name"
              fullWidth
              required
              value={trEquipment}
              onChange={(e) => setTrEquipment(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField
                  label="Category (e.g. PLC)"
                  fullWidth
                  required
                  value={trCategory}
                  onChange={(e) => setTrCategory(e.target.value)}
                  InputProps={{ sx: { color: '#e6f1ff' } }}
                  InputLabelProps={{ style: { color: '#8892b0' } }}
                />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel sx={{ color: '#8892b0' }}>Severity</InputLabel>
                  <Select
                    value={trSeverity}
                    onChange={(e) => setTrSeverity(e.target.value)}
                    sx={{ color: '#e6f1ff' }}
                  >
                    <MenuItem value="Low">Low</MenuItem>
                    <MenuItem value="Medium">Medium</MenuItem>
                    <MenuItem value="High">High</MenuItem>
                    <MenuItem value="Critical">Critical</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            <TextField
              label="Description of Problem"
              fullWidth
              multiline
              rows={2}
              required
              value={trDesc}
              onChange={(e) => setTrDesc(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <TextField
              label="Identified Root Cause"
              fullWidth
              multiline
              rows={2}
              required
              value={trCause}
              onChange={(e) => setTrCause(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <TextField
              label="Resolution Action"
              fullWidth
              multiline
              rows={2}
              required
              value={trResolution}
              onChange={(e) => setTrResolution(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
          </DialogContent>
          <DialogActions sx={{ p: 3 }}>
            <Button onClick={() => setTroubleOpen(false)} sx={{ color: '#8892b0' }}>Cancel</Button>
            <Button type="submit" variant="contained">Create Record</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* NOTEPAD NOTES MODAL */}
      <Dialog open={notesOpen} onClose={() => setNotesOpen(false)} PaperProps={{ sx: { bgcolor: '#112240', color: '#e6f1ff', borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>{editingNoteId ? 'Edit Note' : 'Create Notepad Entry'}</DialogTitle>
        <form onSubmit={handleNoteSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '450px' }}>
            <TextField
              label="Note Title"
              fullWidth
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
            <TextField
              label="Note Content"
              fullWidth
              multiline
              rows={8}
              required
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
            />
          </DialogContent>
          <DialogActions sx={{ p: 3 }}>
            <Button onClick={() => setNotesOpen(false)} sx={{ color: '#8892b0' }}>Cancel</Button>
            <Button type="submit" variant="contained">{editingNoteId ? 'Save Changes' : 'Save Note'}</Button>
          </DialogActions>
        </form>
      </Dialog>
      {/* DOCUMENT PREVIEW MODAL */}
      <Dialog 
        open={previewOpen} 
        onClose={() => setPreviewOpen(false)} 
        maxWidth="lg" 
        fullWidth
        PaperProps={{ sx: { bgcolor: '#0b192f', color: '#e6f1ff', height: '80vh', borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#112240', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#00e5ff' }}>{previewTitle} - Drawing Preview</Typography>
          <Button onClick={() => setPreviewOpen(false)} sx={{ color: '#8892b0', textTransform: 'none' }}>Close Preview</Button>
        </DialogTitle>
        <DialogContent sx={{ p: 0, overflow: 'hidden', height: '100%' }}>
          <iframe 
            src={previewUrl} 
            title={previewTitle} 
            width="100%" 
            height="100%" 
            style={{ border: 'none', background: '#ffffff' }}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default ProjectWorkspace;
