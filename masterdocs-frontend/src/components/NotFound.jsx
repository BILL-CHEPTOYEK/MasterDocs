import { Link } from 'react-router-dom';
import useSeo from '../hooks/useSeo';

const NotFound = () => {
  useSeo({
    title: 'Page not found',
    description: 'That page does not exist. Browse the MasterDocs PDF tools instead.',
  });

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-6xl font-bold text-red-700 mb-2">404</p>
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Page not found</h1>
        <p className="text-sm text-gray-600 mb-6">
          That tool does not exist — it may have been renamed.
        </p>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded-sm bg-red-700 text-white text-sm font-medium hover:bg-red-800"
        >
          Browse all tools
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
