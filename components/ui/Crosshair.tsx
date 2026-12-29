export default function Crosshair({ focused }: { focused: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      <span
        data-focused={focused}
        className="transition-transform data-[focused=true]:scale-150 data-[focused=true]:ring-1 data-[focused=true]:ring-amber-300 data-[focused=true]:ring-offset-2 data-[focused=true]:ring-offset-black size-1.5 rounded-full bg-amber-100 shadow-[0_0_0_1px_#160e09,0_0_8px_#f5d18b]"
      />
    </div>
  );
}
