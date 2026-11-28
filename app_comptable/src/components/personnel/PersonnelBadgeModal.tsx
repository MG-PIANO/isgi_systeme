import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, IdCard } from 'lucide-react';

export interface PersonnelQrIdentity {
  matricule?: string | null;
  nom?: string | null;
  prenom?: string | null;
  type_personnel?: 'enseignant' | 'administratif' | string;
  role_administratif?: string | null;
}

export function buildPersonnelQrPayload(personnel: PersonnelQrIdentity): string {
  const matricule = personnel.matricule?.trim().toUpperCase() || '';
  const nom = personnel.nom?.trim().toUpperCase() || '';
  const prenom = personnel.prenom?.trim() || '';
  const type_personnel = personnel.type_personnel || 'administratif';
  const role = personnel.role_administratif || '';

  if (!matricule || (!nom && !prenom)) return '';

  return JSON.stringify({
    type: 'ISGI_PERSONNEL',
    version: 1,
    matricule,
    nom,
    prenom,
    type_personnel,
    role
  });
}

export default function PersonnelBadgeModal({
  personnel,
  onClose
}: {
  personnel: PersonnelQrIdentity;
  onClose: () => void;
}) {
  const [dataUrl, setDataUrl] = useState('');
  const payload = buildPersonnelQrPayload(personnel);
  const matricule = personnel.matricule?.trim() || '';

  useEffect(() => {
    let active = true;
    if (!payload) return;

    QRCode.toDataURL(payload, {
      width: 260,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#003087', light: '#ffffff' }
    }).then(url => {
      if (active) setDataUrl(url);
    });

    return () => { active = false; };
  }, [payload]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm print:p-0 print:bg-white">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 print:shadow-none print:border-none print:max-w-none">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
            <IdCard className="w-5 h-5 text-blue-600" />
            <span>Badge Officiel Personnel ISGI</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold text-lg">✕</button>
        </div>

        <div className="p-6 flex flex-col items-center">
          {/* Badge format carte */}
          <div className="w-[320px] rounded-2xl overflow-hidden border-2 border-slate-800 shadow-xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white p-5 flex flex-col items-center text-center relative">
            {/* Header Carte */}
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center font-extrabold text-blue-400 text-xs">
                ISGI
              </div>
              <div className="text-left">
                <div className="font-extrabold text-xs tracking-wider uppercase text-blue-300">Institut Supérieur ISGI</div>
                <div className="text-[10px] text-slate-400">Badge Officiel Professionnel</div>
              </div>
            </div>

            {/* Avatar / Photo */}
            <div className="w-20 h-20 rounded-2xl bg-slate-800 border-2 border-blue-400 flex items-center justify-center text-2xl font-bold text-blue-300 mb-3 shadow-inner">
              {(personnel.nom || '?')[0]}{(personnel.prenom || '?')[0]}
            </div>

            {/* Infos identité */}
            <div className="text-base font-extrabold text-white">
              {personnel.nom} {personnel.prenom}
            </div>
            <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mt-0.5">
              {personnel.type_personnel === 'enseignant' ? '👨‍🏫 Corps Enseignant' : '💼 Personnel Administratif'}
            </div>
            {personnel.role_administratif && (
              <div className="text-[11px] text-slate-300 mt-0.5">
                {personnel.role_administratif}
              </div>
            )}

            <div className="mt-3 px-3 py-1 rounded-full bg-blue-600/30 border border-blue-500/40 font-mono text-xs font-bold text-blue-300">
              {matricule}
            </div>

            {/* QR Code */}
            {dataUrl ? (
              <div className="mt-4 p-2 bg-white rounded-xl shadow-md">
                <img src={dataUrl} alt={`QR ${matricule}`} className="w-32 h-32" />
              </div>
            ) : (
              <div className="mt-4 w-32 h-32 bg-slate-800 rounded-xl flex items-center justify-center text-xs text-slate-500">
                Génération...
              </div>
            )}

            <div className="mt-3 text-[9px] text-slate-400">
              Contrôle d'accès & Pointage officiel · ISGI Brazzaville
            </div>
          </div>

          {/* Boutons actions */}
          <div className="mt-6 flex gap-3 w-full print:hidden">
            <button
              onClick={handlePrint}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 shadow-md transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimer</span>
            </button>
            {dataUrl && (
              <a
                href={dataUrl}
                download={`Badge_QR_${matricule}.png`}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm hover:bg-slate-200 border border-slate-300 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
