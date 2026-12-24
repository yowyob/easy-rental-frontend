'use client';
import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface AuthInputProps {
  icon: React.ReactNode;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  label: string;
  /** Attributs optionnels (accessibilité / saisie). */
  name?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
  /** id d'un texte d'aide ou d'erreur lié au champ. */
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
}

export const AuthInput = ({
  icon,
  type = 'text',
  placeholder,
  value,
  onChange,
  label,
  name,
  required,
  autoComplete,
  inputMode,
  maxLength,
  describedBy,
  invalid,
  disabled,
}: AuthInputProps) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = useId();
  const isPassword = type === 'password';
  const inputType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="space-y-1.5 group w-full">
      <label
        htmlFor={inputId}
        className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-widest ml-1 italic transition-colors group-focus-within:text-[#0528d6]"
      >
        {label}
      </label>
      <div className="relative group">
        <div
          aria-hidden="true"
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#0528d6] transition-colors"
        >
          {React.cloneElement(icon as React.ReactElement, { size: 20 })}
        </div>
        <input
          id={inputId}
          name={name}
          type={inputType}
          placeholder={placeholder}
          value={value}
          required={required}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full bg-slate-50 dark:bg-slate-900 border-2 ${invalid ? 'border-red-300 dark:border-red-800' : 'border-slate-100 dark:border-slate-800'} rounded-xl pl-12 ${isPassword ? 'pr-12' : 'pr-4'} py-3.5 text-sm font-medium text-slate-700 dark:text-white outline-none focus:bg-white dark:focus:bg-[#0f1323] focus:border-[#0528d6] focus-visible:ring-2 focus-visible:ring-[#0528d6]/30 disabled:opacity-60 transition-all shadow-sm`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0528d6] rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#0528d6] transition-colors"
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
};
