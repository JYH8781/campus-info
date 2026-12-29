"use client";

type Option<T extends string> = { value: T; label: string };

/** 라디오 버튼이라 키보드 방향키로도 고를 수 있다. */
export function Chips<T extends string>(props: {
  legend: string;
  name: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  strong?: boolean;
}) {
  const { legend, name, options, value, onChange, strong = false } = props;
  return (
    <fieldset className="min-w-0">
      <legend className={strong ? "sr-only" : "mb-1 text-sm font-semibold text-muted"}>{legend}</legend>
      <div className={strong ? "grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-tint p-1" : "flex flex-wrap gap-2"}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-[0.9375rem] has-checked:font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-pine ${
              strong
                ? "px-1 text-muted has-checked:bg-pine has-checked:text-white"
                : "min-w-11 border border-line px-3 text-ink has-checked:border-pine has-checked:bg-tint has-checked:text-pine"
            }`}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
