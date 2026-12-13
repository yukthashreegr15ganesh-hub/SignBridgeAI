export default function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center" role="status">
      <div className="w-9 h-9 rounded-full border-4 border-sky-100 border-t-sky-600 animate-spin" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
