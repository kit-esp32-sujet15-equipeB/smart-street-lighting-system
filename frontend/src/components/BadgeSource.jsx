export default function BadgeSource({ source }) {
  const isReal = source === 'real';
  return (
    <span className={`badge ${isReal ? 'badge-real' : 'badge-sim'}`}>
      {isReal ? 'REAL' : 'SIMULATED'}
    </span>
  );
}