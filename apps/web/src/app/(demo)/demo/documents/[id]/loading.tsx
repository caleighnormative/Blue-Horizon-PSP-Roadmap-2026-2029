import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';

export default function DocumentDetailLoading() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
      <CircularProgress />
    </Box>
  );
}
