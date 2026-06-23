import React, { useState } from 'react';
import { 
  Box, 
  Card, 
  CardContent, 
  TextField, 
  Button, 
  Typography, 
  Alert, 
  Container, 
  Paper, 
  IconButton,
  InputAdornment,
  Grid
} from '@mui/material';
import { Visibility, VisibilityOff, LockOutlined, Construction } from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err: any) {
      console.error(err);
      if (!err.response) {
        setError('Connection failed: The backend API server cannot be reached on port 8000. Please ensure the backend is running.');
      } else {
        setError(err.response?.data?.detail || 'Invalid username or password');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box 
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        background: 'linear-gradient(135deg, #0a192f 0%, #172a45 100%)',
        py: 4
      }}
    >
      <Container maxWidth="sm">
        <Card 
          sx={{
            background: 'rgba(17, 34, 64, 0.75)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(0, 229, 255, 0.15)',
            boxShadow: '0 8px 32px 0 rgba(0, 229, 255, 0.05)',
            borderRadius: 4
          }}
        >
          <CardContent sx={{ p: { xs: 3, md: 5 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 4 }}>
              <Box 
                sx={{ 
                  p: 2, 
                  borderRadius: '50%', 
                  background: 'rgba(0, 229, 255, 0.1)', 
                  color: '#00e5ff',
                  mb: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Construction sx={{ fontSize: 40 }} />
              </Box>
              <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700, color: '#e6f1ff', textAlign: 'center' }}>
                Industrial Knowledge Engine
              </Typography>
              <Typography variant="body2" sx={{ color: '#8892b0', textAlign: 'center' }}>
                Enterprise Document Repository & AI Troubleshooter
              </Typography>
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              <TextField
                label="Username"
                fullWidth
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                margin="normal"
                variant="outlined"
                InputProps={{
                  sx: { color: '#e6f1ff' }
                }}
                InputLabelProps={{
                  style: { color: '#8892b0' }
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)' },
                    '&:hover fieldset': { borderColor: '#00e5ff' },
                  }
                }}
              />
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                fullWidth
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                margin="normal"
                variant="outlined"
                InputProps={{
                  sx: { color: '#e6f1ff' },
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                        sx={{ color: '#8892b0' }}
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
                InputLabelProps={{
                  style: { color: '#8892b0' }
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)' },
                    '&:hover fieldset': { borderColor: '#00e5ff' },
                  }
                }}
              />

              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={submitting}
                sx={{
                  mt: 3,
                  py: 1.5,
                  fontSize: '1rem',
                  fontWeight: 600,
                  background: 'linear-gradient(90deg, #00b0ff 0%, #00e5ff 100%)',
                  color: '#0a192f',
                  '&:hover': {
                    background: 'linear-gradient(90deg, #00e5ff 0%, #00b0ff 100%)',
                  }
                }}
              >
                {submitting ? 'Authenticating...' : 'Sign In'}
              </Button>
            </form>

            <Paper 
              sx={{ 
                mt: 4, 
                p: 2, 
                background: 'rgba(23, 42, 69, 0.5)', 
                border: '1px solid rgba(255, 255, 255, 0.05)',
                borderRadius: 2
              }}
            >
              <Typography variant="subtitle2" sx={{ color: '#00e5ff', mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                <LockOutlined sx={{ fontSize: 16 }} /> Demo Credentials
              </Typography>
              <Grid container spacing={1}>
                <Grid item xs={12}>
                  <Typography variant="caption" sx={{ color: '#8892b0', display: 'block' }}>
                    • <strong>Admin:</strong> username <code>saran</code> / password <code>password123</code>
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#8892b0', display: 'block' }}>
                    • <strong>Engineer:</strong> username <code>engineer</code> / password <code>password123</code>
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#8892b0', display: 'block' }}>
                    • <strong>Viewer:</strong> username <code>viewer</code> / password <code>password123</code>
                  </Typography>
                </Grid>
              </Grid>
            </Paper>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};

export default Login;
