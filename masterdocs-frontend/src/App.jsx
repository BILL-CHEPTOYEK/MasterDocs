import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './components/Home';
import PdfMerge from './components/PdfMerge';
import PdfSplit from './components/PdfSplit';
import PdfCompress from './components/PdfCompress';
import PdfToImage from './components/PdfToImage';
import ImageToPdf from './components/ImageToPdf';
import PdfOrganize from './components/PdfOrganize';
import PdfProtect from './components/PdfProtect';
import PdfWatermark from './components/PdfWatermark';
import PdfExtract from './components/PdfExtract';
import NotFound from './components/NotFound';
import ErrorBoundary from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/merge" element={<PdfMerge />} />
              <Route path="/split" element={<PdfSplit />} />
              <Route path="/organize" element={<PdfOrganize />} />
              <Route path="/compress" element={<PdfCompress />} />
              <Route path="/pdf-to-image" element={<PdfToImage />} />
              <Route path="/image-to-pdf" element={<ImageToPdf />} />
              <Route path="/watermark" element={<PdfWatermark />} />
              <Route path="/protect" element={<PdfProtect />} />
              <Route path="/extract" element={<PdfExtract />} />
              {/* Without this, an unknown path rendered the navbar over a blank page. */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </div>
      </Router>
    </ErrorBoundary>
  );
}
