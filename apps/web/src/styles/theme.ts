import { createTheme, responsiveFontSizes } from '@mui/material/styles';
import { grey } from '@mui/material/colors';

const defineTheme = createTheme({
  cssVariables: true,
  typography: {
    fontFamily: ['Inter', '"Helvetica Neue"', 'Roboto', 'sans-serif'].join(','),

    // Minor third font ratio via https://typescale.com/
    h1: {
      fontSize: 47,
      fontWeight: 700,
    },
    h2: {
      fontSize: 39,
      fontWeight: 700,
    },
    h3: {
      fontSize: 33,
      fontWeight: 700,
    },
    h4: {
      fontSize: 27,
      fontWeight: 700,
    },
    h5: {
      fontSize: 23,
      fontWeight: 500,
    },
    h6: {
      fontSize: 19,
      fontWeight: 500,
    },
  },
  palette: {
    primary: {
      main: '#5260FE',
    },
    secondary: {
      main: '#252FA1',
    },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: grey[50],
        },
      },
    },
    MuiContainer: {
      styleOverrides: {
        root: {
          '&.MuiContainer-maxWidthMd': {
            maxWidth: '1000px',
          },
        },
      },
    },
  },
});

const theme = responsiveFontSizes(defineTheme);

export default theme;
