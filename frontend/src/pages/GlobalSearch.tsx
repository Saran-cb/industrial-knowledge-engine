import React, { useState } from 'react';
import { 
  Box, 
  Typography, 
  TextField, 
  IconButton, 
  Card, 
  CardContent, 
  Grid, 
  Chip, 
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  Divider
} from '@mui/material';
import { Search, SmartToy, LibraryBooks, AssignmentTurnedIn } from '@mui/icons-material';
import api from '../services/api';

interface SearchSource {
  type: 'document' | 'troubleshooting';
  project_name: string;
  title: string;
  snippet?: string;
  resolution?: string;
  resolved_by?: string;
  date?: string;
  relevance: number;
}

const GlobalSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<SearchSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);
    setAnswer('');
    setSources([]);

    try {
      const response = await api.get(`/search/global?query=${encodeURIComponent(query)}`);
      setAnswer(response.data.answer);
      setSources(response.data.sources);
    } catch (err) {
      console.error(err);
      setAnswer('Failed to obtain search results from global knowledge graph. Please verify connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 1 }}>
      <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, mb: 1 }}>
        Global AI Search
      </Typography>
      <Typography variant="body2" sx={{ color: '#8892b0', mb: 4 }}>
        Search cross-workspace documents, manuals, and troubleshooting archives
      </Typography>

      <form onSubmit={handleSearch} style={{ marginBottom: '32px' }}>
        <Paper 
          sx={{ 
            p: '2px 4px', 
            display: 'flex', 
            alignItems: 'center', 
            bgcolor: 'rgba(17, 34, 64, 0.6)', 
            border: '1px solid rgba(0, 229, 255, 0.2)' 
          }}
        >
          <TextField
            fullWidth
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type search command (e.g. 'Show all PLC failures', 'Show documents uploaded by Saran')"
            InputProps={{
              sx: { color: '#e6f1ff', px: 2 },
              disableUnderline: true
            }}
            variant="standard"
          />
          <IconButton type="submit" color="primary" sx={{ p: '10px', bgcolor: 'rgba(0, 229, 255, 0.1)', m: 1 }}>
            <Search />
          </IconButton>
        </Paper>
      </form>

      {loading && (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8, gap: 2 }}>
          <CircularProgress color="primary" />
          <Typography variant="body2" sx={{ color: '#8892b0' }}>Searching unified vector repository...</Typography>
        </Box>
      )}

      {searched && !loading && (
        <Grid container spacing={4}>
          {/* AI Answer Card */}
          <Grid item xs={12} md={8}>
            <Card sx={{ bgcolor: 'rgba(17, 34, 64, 0.6)', p: 1 }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                  <SmartToy sx={{ color: '#00e5ff' }} />
                  <Typography variant="h6" sx={{ color: '#e6f1ff', fontWeight: 600 }}>RAG Synthesis Answer</Typography>
                </Box>
                <Typography variant="body1" sx={{ color: '#e6f1ff', whiteSpace: 'pre-line', lineHeight: 1.6 }}>
                  {answer}
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          {/* Sources and References */}
          <Grid item xs={12} md={4}>
            <Typography variant="h6" sx={{ color: '#e6f1ff', mb: 2 }}>References & Matches</Typography>
            <List sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 0 }}>
              {sources.map((src, idx) => (
                <ListItem 
                  key={idx} 
                  component={Paper} 
                  sx={{ 
                    flexDirection: 'column', 
                    alignItems: 'flex-start', 
                    bgcolor: 'rgba(17, 34, 64, 0.3)', 
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid rgba(255, 255, 255, 0.05)'
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', mb: 1 }}>
                    <Chip size="small" label={src.project_name} color="primary" variant="outlined" sx={{ fontSize: '0.7rem' }} />
                    <Chip size="small" label={`Relevance: ${(src.relevance * 100).toFixed(0)}%`} color="secondary" sx={{ fontSize: '0.7rem' }} />
                  </Box>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                    {src.type === 'document' ? <LibraryBooks sx={{ fontSize: 16, color: '#00e5ff' }} /> : <AssignmentTurnedIn sx={{ fontSize: 16, color: '#ff4081' }} />}
                    <Typography variant="subtitle2" sx={{ color: '#e6f1ff', fontWeight: 600 }}>{src.title}</Typography>
                  </Box>

                  {src.snippet && (
                    <Typography variant="caption" sx={{ color: '#8892b0', display: 'block', fontStyle: 'italic' }}>
                      "...{src.snippet}..."
                    </Typography>
                  )}

                  {src.resolution && (
                    <Box sx={{ mt: 1, width: '100%' }}>
                      <Typography variant="caption" sx={{ color: '#00e5ff', display: 'block' }}>
                        <strong>Resolution:</strong> {src.resolution}
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                        <Typography variant="caption" sx={{ color: '#8892b0' }}>Uploader: {src.resolved_by}</Typography>
                        <Typography variant="caption" sx={{ color: '#8892b0' }}>{src.date}</Typography>
                      </Box>
                    </Box>
                  )}
                </ListItem>
              ))}

              {sources.length === 0 && (
                <Paper sx={{ p: 3, textAlign: 'center', bgcolor: 'rgba(17, 34, 64, 0.2)' }}>
                  <Typography variant="body2" sx={{ color: '#8892b0' }}>No reference records match this query.</Typography>
                </Paper>
              )}
            </List>
          </Grid>
        </Grid>
      )}
    </Box>
  );
};

export default GlobalSearch;
