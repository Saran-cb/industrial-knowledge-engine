import React, { useEffect, useState } from 'react';
import { 
  Box, 
  Grid, 
  Card, 
  CardContent, 
  Typography, 
  CircularProgress, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow, 
  Paper, 
  Chip,
  Button
} from '@mui/material';
import { 
  FolderSpecial, 
  Description, 
  ReportProblem, 
  People,
  Download,
  History
} from '@mui/icons-material';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, Cell } from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const COLORS = ['#00e5ff', '#ff4081', '#00b0ff', '#ffeb3b', '#9c27b0'];

const Dashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const metricsRes = await api.get('/dashboard/metrics');
        setMetrics(metricsRes.data);
        
        if (user?.role === 'Admin') {
          const auditRes = await api.get('/dashboard/audit');
          setAuditLogs(auditRes.data);
        }
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [user]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  const cards = [
    { title: 'Total Projects', value: metrics?.total_projects, icon: <FolderSpecial sx={{ fontSize: 32 }} />, color: '#00b0ff' },
    { title: 'Total Documents', value: metrics?.total_documents, icon: <Description sx={{ fontSize: 32 }} />, color: '#00e5ff' },
    { title: 'Unresolved/Logged Issues', value: metrics?.total_issues, icon: <ReportProblem sx={{ fontSize: 32 }} />, color: '#ff4081' },
    { title: 'System Users', value: metrics?.total_users, icon: <People sx={{ fontSize: 32 }} />, color: '#ffeb3b' }
  ];

  return (
    <Box sx={{ flexGrow: 1, p: 1 }}>
      <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, mb: 4, color: user?.role === 'Admin' ? '#00e5ff' : 'inherit' }}>
        Operational Knowledge Control
      </Typography>

      {/* Metrics Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {cards.map((card, idx) => (
          <Grid item xs={12} sm={6} md={3} key={idx}>
            <Card sx={{ background: 'rgba(17, 34, 64, 0.6)', backdropFilter: 'blur(10px)' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#8892b0', mb: 1 }}>{card.title}</Typography>
                  <Typography variant="h3" sx={{ fontWeight: 700, color: '#e6f1ff' }}>{card.value}</Typography>
                </Box>
                <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.05)', color: card.color }}>
                  {card.icon}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Charts Grid */}
      <Grid container spacing={4} sx={{ mb: 4 }}>
        {/* Main Bar Chart */}
        <Grid item xs={12} md={8}>
          <Card sx={{ p: 2, background: 'rgba(17, 34, 64, 0.6)' }}>
            <Typography variant="h6" gutterBottom sx={{ mb: 2, color: '#e6f1ff' }}>Uploads & Troubleshooting Activity Trends</Typography>
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics?.trends_chart}>
                  <XAxis dataKey="name" stroke="#8892b0" />
                  <YAxis stroke="#8892b0" />
                  <Tooltip contentStyle={{ backgroundColor: '#112240', border: '1px solid rgba(255,255,255,0.1)' }} />
                  <Legend />
                  <Bar dataKey="uploads" name="Documents Uploaded" fill="#00e5ff" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="issues" name="Issues Logged" fill="#ff4081" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Card>
        </Grid>

        {/* Category Pie Chart */}
        <Grid item xs={12} md={4}>
          <Card sx={{ p: 2, background: 'rgba(17, 34, 64, 0.6)' }}>
            <Typography variant="h6" gutterBottom sx={{ mb: 2, color: '#e6f1ff' }}>Document Categories</Typography>
            <Box sx={{ height: 300, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              {metrics?.category_chart && metrics.category_chart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.category_chart}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {metrics.category_chart.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#112240', border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <Typography variant="body2" sx={{ color: '#8892b0' }}>No document categories uploaded yet</Typography>
              )}
            </Box>
          </Card>
        </Grid>
      </Grid>

      {/* Recents Lists */}
      <Grid container spacing={4} sx={{ mb: 4 }}>
        {/* Recent Files */}
        <Grid item xs={12} md={6}>
          <Typography variant="h6" sx={{ color: '#e6f1ff', mb: 2 }}>Recently Uploaded Files</Typography>
          <TableContainer component={Paper} sx={{ bgcolor: 'rgba(17, 34, 64, 0.4)', borderRadius: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ color: '#8892b0' }}>Document</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Version</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Project</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Uploaded By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {metrics?.recent_files && metrics.recent_files.length > 0 ? (
                  metrics.recent_files.map((file: any) => (
                    <TableRow key={file.id}>
                      <TableCell sx={{ color: '#e6f1ff' }}>{file.file_name}</TableCell>
                      <TableCell><Chip size="small" label={`v${file.version}`} color="primary" variant="outlined" /></TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{file.project_name}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{file.uploader}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ color: '#8892b0', py: 4 }}>No files uploaded yet</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Grid>

        {/* Recent Issues */}
        <Grid item xs={12} md={6}>
          <Typography variant="h6" sx={{ color: '#e6f1ff', mb: 2 }}>Recently Resolved Issues</Typography>
          <TableContainer component={Paper} sx={{ bgcolor: 'rgba(17, 34, 64, 0.4)', borderRadius: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ color: '#8892b0' }}>Issue</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Project</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Severity</TableCell>
                  <TableCell sx={{ color: '#8892b0' }}>Logged By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {metrics?.recent_issues && metrics.recent_issues.length > 0 ? (
                  metrics.recent_issues.map((issue: any) => (
                    <TableRow key={issue.id}>
                      <TableCell sx={{ color: '#e6f1ff' }}>{issue.title}</TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{issue.project_name}</TableCell>
                      <TableCell>
                        <Chip 
                          size="small" 
                          label={issue.severity} 
                          color={issue.severity === 'Critical' || issue.severity === 'High' ? 'secondary' : 'default'} 
                        />
                      </TableCell>
                      <TableCell sx={{ color: '#8892b0' }}>{issue.resolved_by}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ color: '#8892b0', py: 4 }}>No troubleshooting records logged yet</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Grid>
      </Grid>

      {/* Admin Audit Trail */}
      {user?.role === 'Admin' && (
        <Box sx={{ mt: 5 }}>
          <Typography variant="h6" sx={{ color: '#e6f1ff', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
            <History sx={{ color: '#ff4081' }} /> System Audit Trail (Admin Only)
          </Typography>
          <TableContainer component={Paper} sx={{ bgcolor: 'rgba(17, 34, 64, 0.4)', borderRadius: 3, maxHeight: 400 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#112240', color: '#e6f1ff' }}>Timestamp</TableCell>
                  <TableCell sx={{ bgcolor: '#112240', color: '#e6f1ff' }}>User</TableCell>
                  <TableCell sx={{ bgcolor: '#112240', color: '#e6f1ff' }}>Action</TableCell>
                  <TableCell sx={{ bgcolor: '#112240', color: '#e6f1ff' }}>Details</TableCell>
                  <TableCell sx={{ bgcolor: '#112240', color: '#e6f1ff' }}>IP Address</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {auditLogs.map((log: any) => (
                  <TableRow key={log.id}>
                    <TableCell sx={{ color: '#8892b0' }}>{new Date(log.timestamp).toLocaleString()}</TableCell>
                    <TableCell sx={{ color: '#00e5ff', fontWeight: 600 }}>{log.username}</TableCell>
                    <TableCell>
                      <Chip label={log.action} size="small" variant="outlined" sx={{ color: '#ff4081', borderColor: 'rgba(255, 64, 129, 0.5)' }} />
                    </TableCell>
                    <TableCell sx={{ color: '#e6f1ff' }}>{log.details}</TableCell>
                    <TableCell sx={{ color: '#8892b0' }}>{log.ip_address || 'N/A'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}
    </Box>
  );
};

export default Dashboard;
