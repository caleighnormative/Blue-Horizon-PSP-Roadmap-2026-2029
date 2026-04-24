import { Backdrop, CircularProgress } from '@mui/material';

const BackdropLoader = ({
  open,
  handleClose,
}: {
  open: boolean;
  handleClose?: () => void;
}) => {
  return (
    <Backdrop
      sx={(theme) => ({
        backgroundColor: 'rgba(255, 255, 255, 0.7)',
        color: theme.palette.primary.dark,
        zIndex: theme.zIndex.drawer + 1000,
      })}
      open={open}
      onClick={handleClose}
    >
      <CircularProgress color="inherit" />
    </Backdrop>
  );
};

export default BackdropLoader;
