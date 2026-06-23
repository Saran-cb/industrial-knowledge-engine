import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, Navigate } from 'react-router-dom';
import { 
  Box, 
  CssBaseline, 
  ThemeProvider, 
  AppBar, 
  Toolbar, 
  Typography, 
  Button, 
  IconButton, 
  Drawer, 
  List, 
  ListItem,
  ListItemButton,
  ListItemIcon, 
  ListItemText, 
  Avatar, 
  Menu, 
  MenuItem,
  Container,
  useMediaQuery
} from '@mui/material';
import { 
  Menu as MenuIcon, 
  Dashboard as DashboardIcon, 
  FolderCopy, 
  Search as SearchIcon, 
  Brightness4, 
  Brightness7, 
  Logout, 
  Person,
  Engineering
} from '@mui/icons-material';
import { getTheme } from './theme';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectWorkspace from './pages/ProjectWorkspace';
import GlobalSearch from './pages/GlobalSearch';

// Protected Route wrapper
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// Main Layout Wrapper
const MainLayout: React.FC<{ toggleTheme: () => void, mode: 'light' | 'dark' }> = ({ toggleTheme, mode }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  
  const isMobile = useMediaQuery('(max-width:900px)');

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/' },
    { text: 'Workspaces', icon: <FolderCopy />, path: '/workspaces' },
    { text: 'Global AI Search', icon: <SearchIcon />, path: '/search' }
  ];

  const drawerContent = (
    <Box sx={{ width: 250, bgcolor: mode === 'dark' ? '#0a192f' : '#f4f6f9', height: '100%' }}>
      <Box sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Engineering color="primary" />
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>Knowledge Engine</Typography>
      </Box>
      <List>
        {navItems.map((item) => (
          <ListItemButton 
            key={item.text} 
            component={Link} 
            to={item.path}
            onClick={() => setMobileOpen(false)}
            sx={{ mx: 1, borderRadius: 2, '&:hover': { bgcolor: 'rgba(0, 229, 255, 0.08)' } }}
          >
            <ListItemIcon sx={{ color: 'primary.main' }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.text} sx={{ color: 'text.primary' }} />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Container maxWidth="xl">
          <Toolbar disableGutters>
            {isMobile && (
              <IconButton color="inherit" aria-label="open drawer" edge="start" onClick={handleDrawerToggle} sx={{ mr: 2 }}>
                <MenuIcon />
              </IconButton>
            )}
            
            <Engineering sx={{ display: 'flex', mr: 1, color: 'primary.main' }} />
            <Typography
              variant="h6"
              noWrap
              component={Link}
              to="/"
              sx={{
                mr: 4,
                display: 'flex',
                fontWeight: 700,
                color: 'text.primary',
                textDecoration: 'none',
                flexGrow: { xs: 1, md: 0 }
              }}
            >
              Industrial Knowledge Engine
            </Typography>

            {/* Desktop Navigation links */}
            {!isMobile && (
              <Box sx={{ flexGrow: 1, display: 'flex', gap: 2 }}>
                {navItems.map((item) => (
                  <Button 
                    key={item.text} 
                    component={Link} 
                    to={item.path} 
                    startIcon={item.icon}
                    sx={{ color: 'text.primary', '&:hover': { color: 'primary.main' } }}
                  >
                    {item.text}
                  </Button>
                ))}
              </Box>
            )}

            {/* Profile, Theme config */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton onClick={toggleTheme} color="inherit">
                {mode === 'dark' ? <Brightness7 /> : <Brightness4 />}
              </IconButton>
              
              {user && (
                <>
                  <IconButton onClick={handleMenuOpen} sx={{ p: 0 }}>
                    <Avatar sx={{ bgcolor: 'primary.main', color: 'background.default', fontWeight: 600 }}>
                      {user.full_name[0].toUpperCase()}
                    </Avatar>
                  </IconButton>
                  <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={handleMenuClose}
                    PaperProps={{ sx: { mt: 1.5, bgcolor: 'background.paper' } }}
                  >
                    <MenuItem disabled sx={{ opacity: 1, py: 1 }}>
                      <Box>
                        <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 600 }}>{user.full_name}</Typography>
                        <Typography variant="caption" sx={{ color: 'primary.main' }}>Role: {user.role}</Typography>
                      </Box>
                    </MenuItem>
                    <MenuItem onClick={handleLogout} sx={{ gap: 1 }}>
                      <Logout fontSize="small" /> Logout
                    </MenuItem>
                  </Menu>
                </>
              )}
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { boxSizing: 'border-box', width: 250 },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, pt: 12, pb: 6 }}>
        <Container maxWidth="xl">
          <Routes>
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/workspaces" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
            <Route path="/workspace/:projectId" element={<ProtectedRoute><ProjectWorkspace /></ProtectedRoute>} />
            <Route path="/search" element={<ProtectedRoute><GlobalSearch /></ProtectedRoute>} />
          </Routes>
        </Container>
      </Box>
    </Box>
  );
};

const App: React.FC = () => {
  const [mode, setMode] = useState<'light' | 'dark'>('dark');
  const toggleTheme = () => setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  const theme = getTheme(mode);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/*" element={<MainLayout toggleTheme={toggleTheme} mode={mode} />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
