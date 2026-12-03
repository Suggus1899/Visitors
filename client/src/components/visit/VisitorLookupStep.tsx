import { AuthenticatedImage } from '../AuthenticatedImage';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import React from 'react';
import Search from 'lucide-react/dist/esm/icons/search';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right';
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle';
import History from 'lucide-react/dist/esm/icons/history';

interface ValidationState {
    cedula: boolean | null;
    first_name: boolean | null;
    last_name: boolean | null;
}

interface VisitorLookupStepProps {
    cedula: string;
    nationality: 'V' | 'E';
    cedulaError: string;
    formData: { first_name: string; last_name: string; photo_url: string; id_photo_url: string };
    validation: ValidationState;
    loading: boolean;
    canProceed: boolean;
    onCedulaChange: (value: string, nationality?: 'V' | 'E') => void;
    onSearch: () => void;
    onFormDataChange: (field: 'first_name' | 'last_name', value: string) => void;
    onShowHistory: () => void;
    onNext: () => void;
    getInputClass: (valid: boolean | null) => string;
}

const VisitorLookupStep: React.FC<VisitorLookupStepProps> = ({
    cedula, nationality, cedulaError, formData, validation, loading,
    canProceed, onCedulaChange, onSearch, onFormDataChange,
    onShowHistory, onNext, getInputClass
}) => (
    <div className="space-y-4 animate-slideUp">
        {/* Cédula search */}
        <div>
            <label className="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Cédula de Identidad</label>
            <div className="flex items-center gap-2">
                <select
                    aria-label="Nacionalidad"
                    title="V: venezolano · E: extranjero"
                    value={nationality}
                    onChange={(e) => onCedulaChange(cedula, e.target.value as 'V' | 'E')}
                    className="p-3 border border-[color:var(--border-1)] rounded-md bg-[color:var(--surface-0)] font-mono font-bold focus:outline-none cursor-pointer text-[color:var(--text-1)]"
                >
                    <option value="V">V-</option>
                    <option value="E">E-</option>
                </select>
                <div className="relative flex-1">
                    <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="12345678"
                        aria-label="Cédula" value={cedula}
                        onChange={(e) => onCedulaChange(e.target.value)}
                        onBlur={onSearch}
                        maxLength={8}
                        className={`${getInputClass(validation.cedula)} font-mono`}
                    />
                </div>
                <Button
                    type="button"
                    onClick={onSearch}
                    disabled={loading}
                    className="px-3 py-2 rounded-md bg-[color:var(--accent-1)] hover:bg-[color:var(--accent-0)] text-[#081116] transition disabled:opacity-50"
                    title="Buscar visitante"
                >
                    <Search size={18} />
                </Button>
                {validation.cedula === true && (
                    <Button
                        type="button"
                        onClick={onShowHistory}
                        className="px-3 py-2 rounded-md border border-[color:var(--border-1)] bg-[color:var(--surface-2)] text-[color:var(--accent-0)] hover:text-[color:var(--text-1)] transition"
                        title="Ver historial de visitas"
                    >
                        <History size={18} />
                    </Button>
                )}
            </div>
            {cedulaError && (
                <p className="text-red-400 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {cedulaError}
                </p>
            )}
        </div>

        {/* Existing visitor photo */}
        {validation.cedula === true && formData.photo_url && (
            <div className="flex items-center gap-4 p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)]">
                <AuthenticatedImage
                    src={formData.photo_url}
                    alt="Foto del visitante"
                    className="w-16 h-16 rounded-full object-cover border-2 border-[color:var(--accent-0)]"
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }}
                />
                <div className="w-16 h-16 rounded-full bg-[color:var(--surface-1)] flex items-center justify-center border-2 border-[color:var(--border-1)] flex-shrink-0 hidden">
                    <span className="text-[color:var(--text-3)] text-lg font-bold">
                        {(formData.first_name?.[0] || '?').toUpperCase()}
                    </span>
                </div>
                <div className="text-xs text-[color:var(--text-2)]">
                    <span className="text-[color:var(--accent-0)] font-semibold">Foto existente</span>
                    <br />Puede actualizarla en el paso final
                </div>
            </div>
        )}

        {/* Names */}
        <div className="grid grid-cols-2 gap-4">
            <div>
                <label className="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Nombres *</label>
                <Input
                    type="text"
                    placeholder="Juan Carlos"
                    aria-label="Nombres"
                    value={formData.first_name}
                    onChange={(e) => onFormDataChange('first_name', e.target.value)}
                    className={getInputClass(validation.first_name)}
                    required
                />
            </div>
            <div>
                <label className="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Apellidos *</label>
                <Input
                    type="text"
                    placeholder="Pérez García"
                    aria-label="Apellidos"
                    value={formData.last_name}
                    onChange={(e) => onFormDataChange('last_name', e.target.value)}
                    className={getInputClass(validation.last_name)}
                    required
                />
            </div>
        </div>

        <Button
            type="button"
            onClick={onNext}
            disabled={!canProceed}
            className="btn-tech disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
            Siguiente <ArrowRight size={18} />
        </Button>
    </div>
);

export default VisitorLookupStep;
