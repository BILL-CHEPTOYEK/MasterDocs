import { Component } from 'react';

/**
 * Without this, any render-time exception leaves a blank white page with the
 * detail only visible in the console.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-lg w-full bg-white border border-gray-200 rounded-sm p-6 text-center">
          <h1 className="text-xl font-bold text-red-800 mb-2">Something broke</h1>
          <p className="text-sm text-gray-700 mb-4">
            This tool hit an unexpected error. Your files were not uploaded anywhere.
          </p>
          <p className="text-xs text-gray-500 font-mono break-words mb-6">{error.message}</p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 rounded-sm bg-red-700 text-white text-sm font-medium hover:bg-red-800"
            >
              Try again
            </button>
            <a
              href="/"
              className="px-4 py-2 rounded-sm border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Back to tools
            </a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
