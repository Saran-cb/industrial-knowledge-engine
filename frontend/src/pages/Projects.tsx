import React, { useEffect, useState } from 'react';
import { 
  Box, 
  Typography, 
  Grid, 
  Card, 
  CardContent, 
  CardActions, 
  Button, 
  TextField, 
  Dialog, 
  DialogActions, 
  DialogContent, 
  DialogTitle, 
  Alert,
  CircularProgress,
  IconButton,
  Tooltip
} from '@mui/material';
import { CreateNewFolder, Archive, Unarchive, Edit, ArrowForward } from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

interface Project {
  id: string;
  name: string;
  description: string;
  is_archived: boolean;
  created_at: string;
}

const Projects: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  
  const { user } = useAuth();
  const navigate = useNavigate();
  const canEdit = user?.role === 'Admin' || user?.role === 'Engineer';

  const fetchProjects = async () => {
    try {
      const response = await api.get('/projects?include_archived=true');
      setProjects(response.data);
    } catch (err) {
      console.error("Error loading projects:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleOpen = (proj: Project | null = null) => {
    if (proj) {
      setEditProject(proj);
      setName(proj.name);
      setDescription(proj.description || '');
    } else {
      setEditProject(null);
      setName('');
      setDescription('');
    }
    setError('');
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    try {
      if (editProject) {
        // Edit existing project
        await api.put(`/projects/${editProject.id}`, { name, description });
      } else {
        // Create new project
        await api.post('/projects', { name, description });
      }
      fetchProjects();
      handleClose();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to process project action');
    }
  };

  const handleArchive = async (proj: Project, archiveState: boolean) => {
    try {
      await api.put(`/projects/${proj.id}`, { is_archived: archiveState });
      fetchProjects();
    } catch (err) {
      console.error("Archive error:", err);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Project Workspaces
        </Typography>
        {canEdit && (
          <Button 
            variant="contained" 
            startIcon={<CreateNewFolder />} 
            onClick={() => handleOpen()}
            sx={{
              background: 'linear-gradient(90deg, #00b0ff 0%, #00e5ff 100%)',
              color: '#0a192f',
              fontWeight: 600
            }}
          >
            Create Workspace
          </Button>
        )}
      </Box>

      <Grid container spacing={3}>
        {projects.map((proj) => (
          <Grid item xs={12} sm={6} md={4} key={proj.id}>
            <Card 
              sx={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                opacity: proj.is_archived ? 0.6 : 1,
                bgcolor: proj.is_archived ? 'rgba(17, 34, 64, 0.2)' : 'rgba(17, 34, 64, 0.6)',
                transition: 'transform 0.2s',
                '&:hover': {
                  transform: proj.is_archived ? 'none' : 'translateY(-4px)'
                }
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="h5" component="h2" sx={{ fontWeight: 600, color: '#e6f1ff' }}>
                    {proj.name}
                  </Typography>
                  {proj.is_archived && (
                    <Typography variant="caption" sx={{ color: '#ff4081', border: '1px solid #ff4081', px: 1, borderRadius: 1 }}>
                      Archived
                    </Typography>
                  )}
                </Box>
                <Typography variant="body2" sx={{ color: '#8892b0', minHeight: 60 }}>
                  {proj.description || 'No description provided.'}
                </Typography>
              </CardContent>
              <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
                <Box>
                  {canEdit && (
                    <>
                      <Tooltip title="Edit Details">
                        <IconButton size="small" onClick={() => handleOpen(proj)} sx={{ color: '#8892b0' }}>
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {proj.is_archived ? (
                        <Tooltip title="Restore Workspace">
                          <IconButton size="small" onClick={() => handleArchive(proj, false)} sx={{ color: '#00e5ff' }}>
                            <Unarchive fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <Tooltip title="Archive Workspace">
                          <IconButton size="small" onClick={() => handleArchive(proj, true)} sx={{ color: '#ff4081' }}>
                            <Archive fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </>
                  )}
                </Box>
                
                {!proj.is_archived && (
                  <Button 
                    size="small" 
                    endIcon={<ArrowForward />} 
                    onClick={() => navigate(`/workspace/${proj.id}`)}
                    sx={{ color: '#00e5ff' }}
                  >
                    Open Workspace
                  </Button>
                )}
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} PaperProps={{ sx: { bgcolor: '#112240', color: '#e6f1ff', borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>{editProject ? 'Edit Workspace Details' : 'Create New Project Workspace'}</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <TextField
              label="Workspace Name"
              fullWidth
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              margin="dense"
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
              sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } } }}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              margin="dense"
              InputProps={{ sx: { color: '#e6f1ff' } }}
              InputLabelProps={{ style: { color: '#8892b0' } }}
              sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } } }}
            />
          </DialogContent>
          <DialogActions sx={{ p: 3 }}>
            <Button onClick={handleClose} sx={{ color: '#8892b0' }}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary">
              {editProject ? 'Save' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default Projects;
