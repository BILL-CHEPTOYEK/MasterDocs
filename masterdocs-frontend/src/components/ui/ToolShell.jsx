import useSeo from '../../hooks/useSeo';

/**
 * Page chrome shared by every tool: heading, description, document title and
 * meta tags, and an optional "how it works" panel.
 */
const ToolShell = ({ title, highlight, description, seo, steps, children }) => {
  useSeo(seo);

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-red-800 mb-2">
            {title}{' '}
            {highlight && (
              <span className="text-white bg-red-700 px-2 py-1 rounded-sm">{highlight}</span>
            )}
          </h1>
          <p className="text-gray-700 text-sm sm:text-base">{description}</p>
        </header>

        <div className="space-y-6">{children}</div>

        {steps && steps.length > 0 && (
          <section className="mt-8 bg-white border border-gray-200 rounded-sm p-4 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">How it works</h2>
            <ol className="space-y-3">
              {steps.map((step, index) => (
                <li key={step} className="flex items-start">
                  <span className="flex-shrink-0 h-6 w-6 rounded-sm bg-red-100 text-red-700 border border-red-700 flex items-center justify-center text-sm font-semibold">
                    {index + 1}
                  </span>
                  <span className="ml-3 text-sm text-gray-600">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
};

export default ToolShell;
