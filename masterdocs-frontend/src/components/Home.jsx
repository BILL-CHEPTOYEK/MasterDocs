import { Link } from 'react-router-dom';
import { TOOLS } from '../lib/tools';
import useSeo from '../hooks/useSeo';

const FEATURES = [
  {
    title: 'Runs in your browser',
    body: 'Merge, split, organize, watermark and convert happen on your device. Most tools never upload the file at all.',
    icon: 'M13 10V3L4 14h7v7l9-11h-7z',
  },
  {
    title: 'Private by design',
    body: 'Nothing is stored. What is processed on the server is held in memory for the request and discarded.',
    icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  },
  {
    title: 'Keeps your text intact',
    body: 'Compression recompresses images, not words — text stays selectable and searchable, links and bookmarks survive.',
    icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  },
];

const Home = () => {
  useSeo({
    title: 'Free PDF tools — merge, split, compress, convert',
    description:
      'Merge, split, organize, compress, watermark, protect and convert PDFs for free. Most tools run entirely in your browser, so your files never leave your device.',
    path: '/',
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-14 pt-8">
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-4 tracking-tight">
            Master Your <span className="text-red-700">Documents</span>
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Nine PDF tools. Fast, private, and free — most of them run entirely
            in your browser.
          </p>
        </header>

        {/* Each card is a single link: the old version put onClick on a div with
            a decorative button inside, which no keyboard user could reach. */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {TOOLS.map((tool) => (
            <li key={tool.path}>
              <Link
                to={tool.path}
                className="group h-full flex flex-col bg-white rounded-sm border border-gray-200 p-6 transition-all hover:-translate-y-1 hover:border-red-300 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
              >
                <span className="text-red-700 mb-4 transition-transform group-hover:scale-110 origin-left">
                  <svg
                    className="w-10 h-10"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d={tool.icon}
                    />
                  </svg>
                </span>
                <h2 className="text-lg font-bold text-gray-900 mb-1.5">{tool.title}</h2>
                <p className="text-sm text-gray-600 leading-snug flex-1">
                  {tool.description}
                </p>
                <span className="mt-4 inline-flex items-center text-sm font-medium text-red-700">
                  Open
                  <svg
                    className="w-4 h-4 ml-1.5 transition-transform group-hover:translate-x-1"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 7l5 5m0 0l-5 5m5-5H6"
                    />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="mt-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="p-6 text-center">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-6 h-6 text-red-700"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d={feature.icon}
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600 text-sm">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Home;
