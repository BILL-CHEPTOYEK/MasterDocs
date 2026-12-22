import { useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ResultSummary from './ui/ResultSummary';
import ProgressBar from './ui/ProgressBar';
import useToolRun from '../hooks/useToolRun';
import { formatBytes } from '../lib/formatBytes';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

const POSITIONS = [
  { value: 'bottom-center', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

const FORMATS = [
  { value: '{n}', label: '1, 2, 3' },
  { value: 'Page {n}', label: 'Page 1' },
  { value: 'Page {n} of {total}', label: 'Page 1 of 10' },
  { value: '- {n} -', label: '- 1 -' },
];

const PdfWatermark = () => {
  const [tab, setTab] = useState('watermark');
  const [file, setFile] = useState(null);

  const [text, setText] = useState('CONFIDENTIAL');
  const [opacity, setOpacity] = useState(0.3);
  const [fontSize, setFontSize] = useState(48);
  const [rotation, setRotation] = useState(45);

  const [format, setFormat] = useState('{n}');
  const [position, setPosition] = useState('bottom-center');
  const [startAt, setStartAt] = useState(1);
  const [numberSize, setNumberSize] = useState(11);

  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const handleSubmit = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }

    if (tab === 'watermark') {
      if (!text.trim()) {
        setError('Enter the watermark text.');
        return;
      }
      run(() =>
        pdfTools.watermark(file, {
          text,
          opacity: Number(opacity),
          fontSize: Number(fontSize),
          rotation: Number(rotation),
        }),
      );
      return;
    }

    run(() =>
      pdfTools.addPageNumbers(file, {
        format,
        position,
        startAt: Number(startAt),
        fontSize: Number(numberSize),
      }),
    );
  };

  return (
    <ToolShell
      title="Watermark &"
      highlight="page numbers"
      description="Stamp text across every page, or add page numbers."
      seo={{
        title: 'Add watermark or page numbers to a PDF',
        description:
          'Stamp a diagonal watermark across every page or add page numbers in any corner. Runs in your browser; text stays selectable.',
        path: '/watermark',
      }}
      steps={[
        'Choose whether you want a watermark or page numbers.',
        'Pick the text, size, position and opacity.',
        'Apply and download — the original text stays selectable.',
      ]}
    >
      <div className="bg-white border border-gray-200 rounded-sm p-4">
        <div className="inline-flex rounded-sm border border-gray-300 overflow-hidden">
          {[
            { id: 'watermark', label: 'Watermark' },
            { id: 'numbers', label: 'Page numbers' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setTab(option.id);
                reset();
              }}
              aria-pressed={tab === option.id}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                tab === option.id
                  ? 'bg-red-700 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {!file && (
        <FileDropzone
          label="Choose a PDF file"
          hint="PDF files only · processed in your browser"
          onFiles={([incoming]) => {
            reset();
            setFile(incoming);
          }}
          onReject={setError}
        />
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Applying" />}
      <ResultSummary
        result={result}
        onDownloadAgain={() => result && download(result.blob, result.filename)}
      />

      {file && (
        <div className="bg-white border border-gray-200 rounded-sm">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
              <p className="text-xs text-gray-500">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                reset();
              }}
              className="text-sm text-gray-600 hover:text-red-700 font-medium"
            >
              Change file
            </button>
          </div>

          {tab === 'watermark' ? (
            <div className="p-4 border-b border-gray-200 space-y-4">
              <div>
                <label
                  htmlFor="watermark-text"
                  className="block text-sm font-medium text-gray-900 mb-2"
                >
                  Watermark text
                </label>
                <input
                  id="watermark-text"
                  type="text"
                  maxLength={120}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-transparent"
                />
              </div>

              <Slider
                id="watermark-opacity"
                label={`Opacity: ${Math.round(opacity * 100)}%`}
                min={0.05}
                max={1}
                step={0.05}
                value={opacity}
                onChange={setOpacity}
              />
              <Slider
                id="watermark-size"
                label={`Text size: ${fontSize} pt`}
                min={8}
                max={200}
                step={2}
                value={fontSize}
                onChange={setFontSize}
              />
              <Slider
                id="watermark-rotation"
                label={`Angle: ${rotation}°`}
                min={0}
                max={90}
                step={5}
                value={rotation}
                onChange={setRotation}
              />

              <WatermarkPreview text={text} opacity={opacity} rotation={rotation} />
            </div>
          ) : (
            <div className="p-4 border-b border-gray-200 space-y-4">
              <div>
                <label
                  htmlFor="number-format"
                  className="block text-sm font-medium text-gray-900 mb-2"
                >
                  Format
                </label>
                <select
                  id="number-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                >
                  {FORMATS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="number-position"
                  className="block text-sm font-medium text-gray-900 mb-2"
                >
                  Position
                </label>
                <select
                  id="number-position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                >
                  {POSITIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="number-start"
                  className="block text-sm font-medium text-gray-900 mb-2"
                >
                  Start numbering at
                </label>
                <input
                  id="number-start"
                  type="number"
                  min={0}
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="w-32 px-3 py-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-2 focus:ring-red-700"
                />
              </div>

              <Slider
                id="number-size"
                label={`Text size: ${numberSize} pt`}
                min={6}
                max={36}
                step={1}
                value={numberSize}
                onChange={setNumberSize}
              />
            </div>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleSubmit} busy={busy} busyLabel="Applying…">
              {tab === 'watermark' ? 'Add watermark' : 'Add page numbers'}
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

const Slider = ({ id, label, min, max, step, value, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-900 mb-2">
      {label}
    </label>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number.parseFloat(e.target.value))}
      className="w-full h-2 bg-gray-200 rounded-sm appearance-none cursor-pointer accent-red-700"
    />
  </div>
);

/** A cheap CSS approximation so settings can be judged without a round trip. */
const WatermarkPreview = ({ text, opacity, rotation }) => (
  <div>
    <p className="block text-sm font-medium text-gray-900 mb-2">Preview</p>
    <div className="relative h-40 border border-gray-200 rounded-sm bg-white overflow-hidden grid place-items-center">
      <div className="absolute inset-0 p-4 text-[8px] leading-relaxed text-gray-400 select-none">
        {'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(18)}
      </div>
      <span
        className="relative font-bold text-gray-500 whitespace-nowrap"
        style={{
          opacity,
          transform: `rotate(-${rotation}deg)`,
          fontSize: '1.25rem',
        }}
      >
        {text || ' '}
      </span>
    </div>
  </div>
);

export default PdfWatermark;
