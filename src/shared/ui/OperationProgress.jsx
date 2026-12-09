import './operation-progress.css';

export default function OperationProgress({ label }) {
  return <div className="operation-progress" role="status">
    <span>{label}</span>
    <div className="operation-progress-track" aria-hidden="true"><i/></div>
  </div>;
}
