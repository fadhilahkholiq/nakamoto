import { useParams } from 'react-router-dom';
import { ReaderShell } from '../components/reader/ReaderShell';

export function ReaderPage() {
  const { ocaid = '' } = useParams<{ ocaid: string }>();

  return <ReaderShell ocaid={ocaid} />;
}

export default ReaderPage;
