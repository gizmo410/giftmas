const FLAKES = [
  { left: "6%", delay: "0s", duration: "16s", size: "7px", opacity: 0.8 },
  { left: "14%", delay: "2s", duration: "19s", size: "5px", opacity: 0.55 },
  { left: "24%", delay: "5s", duration: "14s", size: "8px", opacity: 0.7 },
  { left: "33%", delay: "1s", duration: "21s", size: "4px", opacity: 0.5 },
  { left: "42%", delay: "7s", duration: "17s", size: "6px", opacity: 0.75 },
  { left: "51%", delay: "3s", duration: "15s", size: "9px", opacity: 0.45 },
  { left: "61%", delay: "6s", duration: "18s", size: "5px", opacity: 0.7 },
  { left: "70%", delay: "0.5s", duration: "22s", size: "7px", opacity: 0.55 },
  { left: "78%", delay: "4s", duration: "13s", size: "4px", opacity: 0.8 },
  { left: "86%", delay: "8s", duration: "20s", size: "6px", opacity: 0.5 },
  { left: "93%", delay: "2.5s", duration: "16s", size: "8px", opacity: 0.65 },
  { left: "48%", delay: "9s", duration: "18s", size: "5px", opacity: 0.4 },
];

export const Snow = () => (
  <div className="snow" aria-hidden="true">
    {FLAKES.map((flake) => (
      <span
        key={`${flake.left}-${flake.delay}`}
        className="snowflake"
        style={{
          left: flake.left,
          animationDelay: flake.delay,
          animationDuration: flake.duration,
          width: flake.size,
          height: flake.size,
          opacity: flake.opacity,
        }}
      />
    ))}
  </div>
);
