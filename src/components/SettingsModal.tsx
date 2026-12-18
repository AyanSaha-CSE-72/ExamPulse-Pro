import React, { useState } from 'react';
import { Settings, Server, HardDrive, MessageSquareText, Building2, Send, CheckCircle2, AlertTriangle, Database } from 'lucide-react';
import type { SmsGatewayId, SmsLanguage } from '../types/exam';
import { useAppData } from '../services/AppDataProvider';
import { DEFAULT_TEMPLATE_BN, DEFAULT_TEMPLATE_EN } from '../services/seed';
import { buildMessage, countSegments, SMS_RATE_BDT } from '../services/sms';
import { Badge, Button, Field, Modal, Segmented, inputClass } from './ui';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { institute, updateInstitute, backend, baseUrl, connectServer, disconnectServer, pushLocalToServer, upsertSmsLogs, toast } = useAppData();
  const [name, setName] = useState(institute.name);
  const [eiin, setEiin] = useState(institute.eiin);
  const [sms, setSms] = useState({ ...institute.sms });
  const [url, setUrl] = useState(baseUrl);
  const [connecting, setConnecting] = useState(false);
  const [testPhone, setTestPhone] = useState('01712345678');

  const save = async (): Promise<void> => {
    await updateInstitute({ name: name.trim() || institute.name, eiin: eiin.trim(), sms });
    toast('Institute & SMS gateway settings saved', 'success');
    onClose();
  };

  const connect = async (): Promise<void> => {
    setConnecting(true);
    const res = await connectServer(url);
    setConnecting(false);
    toast(res.message, res.ok ? 'success' : 'error');
  };

  const sendTest = async (): Promise<void> => {
    const body = buildMessage(sms.language === 'bn' ? sms.templateBn : sms.templateEn, { name: 'Test Guardian', roll: '100901', score: 85, max: 100, gpa: '5.00', position: 1, exam: 'Sample Exam', institute: institute.name, class: 'HSC 2026', set: 'A' });
    const seg = countSegments(body, sms.language);
    await upsertSmsLogs([
      {
        id: `sms_test_${Date.now()}`,
        examId: null,
        resultId: null,
        roll: '100901',
        recipient: testPhone,
        studentName: 'Test Guardian',
        gateway: sms.gateway,
        language: sms.language,
        body,
        segments: seg,
        status: 'Delivered',
        cost: seg * SMS_RATE_BDT,
        providerMessageId: 'SIM-TEST',
        error: null,
        simulated: backend === 'local',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    toast(backend === 'local' ? `Test message rendered (${seg} segment). Saved to the SMS log as simulated – connect the server with real credentials to send.` : 'Test SMS dispatched via the server.', 'success');
  };

  const previewVars = { name: 'Tanvir Ahmed', roll: '100901', score: 87, max: 100, gpa: '5.00', position: 3, exam: 'DU Ka Unit Model Test', institute: institute.name, class: 'HSC 2026', set: 'B' };
  const preview = buildMessage(sms.language === 'bn' ? sms.templateBn : sms.templateEn, previewVars);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Institute, SMS gateway & backend settings"
      subtitle="Credentials are stored with your institute record (browser localStorage in Local mode, or the server database when connected)."
      icon={<Settings className="w-4 h-4" />}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} icon={<CheckCircle2 className="w-4 h-4" />}>
            Save settings
          </Button>
        </>
      }
    >
      <div className="p-5 space-y-6">
        <section>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Building2 className="w-4 h-4 text-indigo-600" /> Institute</h4>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Institute name" className="md:col-span-2">
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="EIIN">
              <input className={inputClass} value={eiin} onChange={(e) => setEiin(e.target.value)} placeholder="e.g. 130874" />
            </Field>
          </div>
        </section>

        <section>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2"><MessageSquareText className="w-4 h-4 text-indigo-600" /> Bangladeshi SMS gateway</h4>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Gateway provider">
              <Segmented<SmsGatewayId>
                value={sms.gateway}
                onChange={(gateway) => setSms({ ...sms, gateway })}
                options={[
                  { value: 'bulksmsbd', label: 'BulkSMSBD' },
                  { value: 'sslwireless', label: 'SSL Wireless' },
                ]}
              />
            </Field>
            <Field label="SMS language">
              <Segmented<SmsLanguage>
                value={sms.language}
                onChange={(language) => setSms({ ...sms, language })}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'bn', label: 'Bangla Unicode' },
                ]}
              />
            </Field>
            <Field label="API key / API token" hint={sms.gateway === 'bulksmsbd' ? 'BulkSMSBD api_key' : 'SSL Wireless api_token'}>
              <input type="password" className={inputClass + ' font-mono'} value={sms.apiKey} onChange={(e) => setSms({ ...sms, apiKey: e.target.value })} placeholder="••••••••••••••••" />
            </Field>
            <Field label={sms.gateway === 'bulksmsbd' ? 'Sender ID (approved)' : 'SID (Sender ID)'} hint={sms.gateway === 'bulksmsbd' ? 'Approved sender id, e.g. 8809610000000' : 'SSL Wireless numeric SID'}>
              <input className={inputClass + ' font-mono'} value={sms.gateway === 'bulksmsbd' ? sms.senderId : sms.sslSid} onChange={(e) => setSms(sms.gateway === 'bulksmsbd' ? { ...sms, senderId: e.target.value } : { ...sms, sslSid: e.target.value })} />
            </Field>
          </div>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="English template" hint="Placeholders: {name} {roll} {score} {max} {gpa} {position} {exam} {institute} {class} {set}">
              <textarea className={inputClass + ' min-h-[84px]'} value={sms.templateEn} onChange={(e) => setSms({ ...sms, templateEn: e.target.value })} />
            </Field>
            <Field label="Bangla Unicode template">
              <textarea className={inputClass + ' min-h-[84px]'} value={sms.templateBn} onChange={(e) => setSms({ ...sms, templateBn: e.target.value })} />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSms({ ...sms, templateEn: DEFAULT_TEMPLATE_EN, templateBn: DEFAULT_TEMPLATE_BN })}>
              Reset templates
            </Button>
            <div className="flex items-center gap-1.5">
              <input className={inputClass + ' !w-40 font-mono'} value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="01XXXXXXXXX" />
              <Button size="sm" variant="secondary" icon={<Send className="w-3.5 h-3.5" />} onClick={() => void sendTest()}>
                Test SMS
              </Button>
            </div>
            <Badge tone={backend === 'local' ? 'amber' : 'green'}>{backend === 'local' ? 'Simulated (no server)' : 'Live via API server'}</Badge>
          </div>
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="font-bold text-slate-700">Preview ({sms.language === 'bn' ? 'Bangla' : 'English'}) – {countSegments(preview, sms.language)} segment(s), ≈ {(countSegments(preview, sms.language) * SMS_RATE_BDT).toFixed(2)} BDT</div>
            <p className="mt-1 text-slate-600 whitespace-pre-wrap">{preview}</p>
          </div>
        </section>

        <section>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Database className="w-4 h-4 text-indigo-600" /> Backend connection</h4>
          <div className="mt-3 rounded-xl border border-slate-200 p-3 flex items-center gap-3">
            {backend === 'server' ? <Server className="w-5 h-5 text-emerald-600" /> : <HardDrive className="w-5 h-5 text-amber-600" />}
            <div className="text-xs">
              <div className="font-bold text-slate-900">{backend === 'server' ? 'Connected to ExamPulse API server' : 'Local mode – browser localStorage'}</div>
              <div className="text-slate-500">
                {backend === 'server' ? baseUrl : 'Run the Express server (server/ folder: npm install && npm start) and connect to enable shared collections, live SMS gateways and delivery reports.'}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-col md:flex-row gap-2">
            <input className={inputClass + ' font-mono'} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:4000/api" />
            {backend === 'server' ? (
              <>
                <Button variant="secondary" onClick={() => void disconnectServer()} icon={<HardDrive className="w-3.5 h-3.5" />}>
                  Use local storage
                </Button>
                <Button variant="secondary" onClick={() => void pushLocalToServer()} icon={<Server className="w-3.5 h-3.5" />}>
                  Push local data to server
                </Button>
              </>
            ) : (
              <Button onClick={() => void connect()} disabled={connecting} icon={<Server className="w-3.5 h-3.5" />}>
                {connecting ? 'Testing connection…' : 'Connect to server'}
              </Button>
            )}
          </div>
          <div className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-500">
            <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
            If the page is served over HTTPS, the API must also be HTTPS (mixed-content rules). Mixed http://localhost APIs work from http://localhost pages only.
          </div>
        </section>
      </div>
    </Modal>
  );
};
