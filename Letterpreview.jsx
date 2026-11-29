import React from 'react';

const LetterPreview = ({ letterText, submitted, copied, onCopy, onPrint }) => {
  return (
    <div className="flex flex-col print:block">
      <style>{`
        @media print {
          @page {
            margin: 0.75in;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>

      <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 flex-grow print:shadow-none print:border-none print:p-0 print:rounded-none">
        <div className="flex items-center justify-between border-b pb-3 mb-6 print:hidden">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Live Letter Preview
          </span>
          {submitted && (
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2.5 py-0.5 rounded-full font-medium">
              Ready to Submit
            </span>
          )}
        </div>

        <pre className="whitespace-pre-wrap font-serif text-slate-800 text-sm sm:text-base leading-relaxed print:text-black print:text-[12pt] print:leading-loose">
          {letterText}
        </pre>
      </div>

      <div className="mt-4 flex gap-3 print:hidden">
        <button
          type="button"
          onClick={onCopy}
          className="flex-1 bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium py-2.5 px-4 rounded-lg transition"
        >
          {copied ? 'Copied to Clipboard!' : 'Copy Letter Text'}
        </button>
        <button
          type="button"
          onClick={onPrint}
          className="flex-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-medium py-2.5 px-4 rounded-lg transition"
        >
          Print / Save as PDF
        </button>
      </div>
    </div>
  );
};

export default LetterPreview;