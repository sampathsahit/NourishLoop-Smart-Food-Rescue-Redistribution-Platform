import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileUp, ShieldAlert } from 'lucide-react';
import { NourishLogo } from '../../components/NourishLogo';
import { usePlatform } from '../../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { evaluatePasswordStrength } from '../../utils/helpers';
import { inputCls, labelCls, primaryBtnCls } from '../../components/common/UI';

export const RegisterPage: React.FC = () => {
  const { role: paramRole } = useParams();
  const [search] = useSearchParams();
  const rawRole = (paramRole || search.get('role') || 'donor').toLowerCase();
  const normalizedRole =
    rawRole === 'ngos' || rawRole === 'receiver'
      ? 'receiver'
      : rawRole === 'delivery'
      ? 'delivery'
      : rawRole === 'donors' || rawRole === 'donor'
      ? 'donor'
      : rawRole === 'admin'
      ? 'admin'
      : 'donor';

  const { registerUser } = usePlatform();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    organizationName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: 'Kochi',
    state: 'Kerala',
    pinCode: '682011',
    // Donor
    organizationType: normalizedRole === 'receiver' ? 'NGO' : 'Restaurant',
    businessCategory: 'Hospitality',
    foodHandlingContact: '',
    operatingHours: '9:00 AM – 10:00 PM',
    fssaiRef: 'FSSAI-****-1204',
    // Receiver
    regRef: 'TRUST-****-9901',
    darpanRef: 'KL/2026/****042',
    beneficiariesServed: '120',
    dailyFoodRequirementKg: '45',
    maxCapacityKg: '90',
    storageAvailable: true,
    refrigerationAvailable: true,
    dietaryRequirements: 'Vegetarian, Vegan',
    branchesCount: '1',
    // Delivery
    onboardingType: 'Individual gig worker',
    serviceArea: 'City Centre',
    preferredHours: '5:00 PM – 11:00 PM',
    vehicleType: 'Two-Wheeler',
    vehicleRegRef: 'KL-07-**-8820',
    licenceRef: 'DL-****-441',
    vehicleCapacityKg: '40',
    insulatedCarrier: true,
    payoutPlaceholder: 'Demo Masked UPI •••• 0000',
    terms: false,
  });

  const [docNames, setDocNames] = useState<string[]>([]);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [error, setError] = useState('');

  if (normalizedRole === 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  const strength = evaluatePasswordStrength(form.password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match.');
    }
    if (!form.terms) {
      return setError('Please accept the terms & Trust and Safety verification policy.');
    }

    const docs =
      normalizedRole === 'donor'
        ? [
            { label: 'Business Registration Certificate', category: 'Business Proof', maskedRef: 'REG-****-NEW1', fileName: docNames[0] || 'business-reg-demo.pdf' },
            { label: 'FSSAI Food Business Licence', category: 'Food Safety', maskedRef: form.fssaiRef || 'FSSAI-****-NEW', fileName: docNames[1] || 'fssai-demo.pdf' },
            { label: 'Representative Identity Proof', category: 'Identity', maskedRef: 'ID-****-DEMO', fileName: docNames[2] || 'rep-id-demo.pdf' },
          ]
        : normalizedRole === 'receiver'
        ? [
            { label: 'NGO / Trust Registration Certificate', category: 'Registration', maskedRef: form.regRef || 'TRUST-****-NEW', fileName: docNames[0] || 'trust-cert-demo.pdf' },
            { label: 'NGO Darpan Unique ID', category: 'Government Registry', maskedRef: form.darpanRef || 'DARPAN-****-NEW', fileName: docNames[1] || 'darpan-demo.pdf' },
            { label: 'Authorized Representative ID', category: 'Identity', maskedRef: 'ID-****-NGO', fileName: docNames[2] || 'rep-id-demo.pdf' },
          ]
        : [
            { label: 'Identity Document', category: 'Identity', maskedRef: 'ID-****-RDR', fileName: docNames[0] || 'id-proof-demo.pdf' },
            { label: 'Driving Licence', category: 'Licence', maskedRef: form.licenceRef || 'DL-****-NEW', fileName: docNames[1] || 'licence-demo.pdf' },
            { label: 'Vehicle Registration & Insurance', category: 'Vehicle', maskedRef: form.vehicleRegRef || 'VEH-****-NEW', fileName: docNames[2] || 'vehicle-rc-demo.pdf' },
          ];

    if (isLiveApiConfigured) {
      try {
        await nourishApi.register({
          role: normalizedRole,
          full_name: form.name,
          organization_name: form.organizationName || form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          address: form.address,
          city: form.city,
          state: form.state,
          pin_code: form.pinCode,
          business_category: form.businessCategory,
          fssai_number_masked: form.fssaiRef,
          registration_number_masked: form.regRef,
          darpan_id_masked: form.darpanRef,
          beneficiaries_served: Number(form.beneficiariesServed || 0),
          daily_requirement_kg: Number(form.dailyFoodRequirementKg || 0),
          max_capacity_kg: Number(form.maxCapacityKg || 0),
          refrigeration_available: form.refrigerationAvailable,
          onboarding_type: form.onboardingType,
          vehicle_type: form.vehicleType,
          vehicle_reg_masked: form.vehicleRegRef,
          licence_number_masked: form.licenceRef,
          vehicle_capacity_kg: Number(form.vehicleCapacityKg || 40),
          insulated_carrier: form.insulatedCarrier,
        });
        for (let i = 0; i < docFiles.length; i += 1) {
          const meta = docs[i] || docs[0];
          await nourishApi.uploadVerificationDocument(meta.label, meta.category, meta.maskedRef, docFiles[i]);
        }
        navigate('/verify-account');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      }
      return;
    }

    const res = registerUser({
      role: normalizedRole,
      name: form.name,
      organizationName: form.organizationName || form.name,
      email: form.email,
      phone: form.phone,
      address: form.address,
      city: form.city,
      state: form.state,
      pinCode: form.pinCode,
      details:
        normalizedRole === 'donor'
          ? {
              organizationType: form.organizationType,
              businessCategory: form.businessCategory,
              foodHandlingContact: form.foodHandlingContact || form.name,
              operatingHours: form.operatingHours,
              fssaiNumberMasked: form.fssaiRef,
            }
          : normalizedRole === 'receiver'
          ? {
              organizationType: form.organizationType,
              registrationNumberMasked: form.regRef,
              darpanIdMasked: form.darpanRef,
              beneficiariesServed: Number(form.beneficiariesServed),
              dailyFoodRequirementKg: Number(form.dailyFoodRequirementKg),
              maxCapacityKg: Number(form.maxCapacityKg),
              storageAvailable: form.storageAvailable,
              refrigerationAvailable: form.refrigerationAvailable,
              dietaryRequirements: form.dietaryRequirements.split(',').map((s) => s.trim()).filter(Boolean),
              operatingHours: form.operatingHours,
              branchesCount: Number(form.branchesCount),
            }
          : {
              onboardingType: form.onboardingType,
              serviceArea: form.serviceArea,
              preferredHours: form.preferredHours,
              vehicleType: form.vehicleType,
              vehicleRegMasked: form.vehicleRegRef,
              licenceMasked: form.licenceRef,
              vehicleCapacityKg: Number(form.vehicleCapacityKg),
              insulatedCarrier: form.insulatedCarrier,
            },
      documents: docs,
    });

    if (!res.ok) return setError(res.message);
    navigate('/verify-account');
  };

  const setField = (k: keyof typeof form, v: unknown) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="min-h-screen bg-[#011F12] px-5 py-8 text-[#FFF1C7] sm:px-8 lg:px-12">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link to="/"><NourishLogo /></Link>
          <Link to="/select-role" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#E5C66A]">
            <ArrowLeft className="h-4 w-4" /> Change Role
          </Link>
        </div>

        <div className="mb-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
            {normalizedRole === 'donor'
              ? 'Food Donor Registration'
              : normalizedRole === 'receiver'
              ? 'NGO & Charitable Trust Registration'
              : 'Delivery Partner Registration'}
          </p>
          <h1 className="mt-1 font-display text-3xl text-[#FFF1C7] sm:text-4xl">
            Create Your Verified Account
          </h1>
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[#E5C66A]/25 bg-[#02422A]/40 p-3 text-[11px] text-[#F5D98C]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Submit masked reference numbers for Trust &amp; Safety verification.
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="luxury-card space-y-6 rounded-3xl p-6 sm:p-8">
          {error && (
            <div className="rounded-xl border border-rose-400/55 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">{error}</div>
          )}

          {/* Core details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>
                {normalizedRole === 'delivery' ? 'Full Name' : 'Contact Person / Authorized Rep'}
              </label>
              <input required value={form.name} onChange={(e) => setField('name', e.target.value)} className={inputCls} placeholder="e.g. Ananya Rao" />
            </div>
            <div>
              <label className={labelCls}>
                {normalizedRole === 'donor' ? 'Organization Name' : normalizedRole === 'receiver' ? 'NGO / Trust Name' : 'Fleet or Display Name'}
              </label>
              <input
                required={normalizedRole !== 'delivery'}
                value={form.organizationName}
                onChange={(e) => setField('organizationName', e.target.value)}
                className={inputCls}
                placeholder={normalizedRole === 'donor' ? 'Emerald Bistro' : normalizedRole === 'receiver' ? 'Hope Haven Trust' : 'Optional for individual'}
              />
            </div>
            <div>
              <label className={labelCls}>Email Address</label>
              <input required type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} className={inputCls} placeholder="name@example.demo" />
            </div>
            <div>
              <label className={labelCls}>Mobile Number</label>
              <input required value={form.phone} onChange={(e) => setField('phone', e.target.value)} className={inputCls} placeholder="+91 98400 00000" />
            </div>
            <div>
              <label className={labelCls}>Password (Demo Only)</label>
              <input required type="password" value={form.password} onChange={(e) => setField('password', e.target.value)} className={inputCls} />
              {form.password && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full transition-all" style={{ width: `${strength.score}%`, backgroundColor: strength.color }} />
                  </div>
                  <span className="text-[10px]" style={{ color: strength.color }}>{strength.label}</span>
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>Confirm Password</label>
              <input required type="password" value={form.confirmPassword} onChange={(e) => setField('confirmPassword', e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Address */}
          <div className="grid grid-cols-1 gap-4 border-t border-[#E5C66A]/15 pt-5 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label className={labelCls}>Street Address</label>
              <input required value={form.address} onChange={(e) => setField('address', e.target.value)} className={inputCls} placeholder="Street, building, landmark" />
            </div>
            <div>
              <label className={labelCls}>City</label>
              <input required value={form.city} onChange={(e) => setField('city', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>State</label>
              <input required value={form.state} onChange={(e) => setField('state', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>PIN Code</label>
              <input required value={form.pinCode} onChange={(e) => setField('pinCode', e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Role-specific fields */}
          {normalizedRole === 'donor' && (
            <div className="grid grid-cols-1 gap-4 border-t border-[#E5C66A]/15 pt-5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Organization Type</label>
                <select value={form.organizationType} onChange={(e) => setField('organizationType', e.target.value)} className={inputCls}>
                  {['Restaurant', 'Hotel', 'Bakery', 'Supermarket', 'Grocery store', 'Catering business', 'Event organizer', 'Other'].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Business Category</label>
                <input value={form.businessCategory} onChange={(e) => setField('businessCategory', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Food Handling Contact</label>
                <input value={form.foodHandlingContact} onChange={(e) => setField('foodHandlingContact', e.target.value)} className={inputCls} placeholder="Kitchen Manager / Chef" />
              </div>
              <div>
                <label className={labelCls}>Operating Hours</label>
                <input value={form.operatingHours} onChange={(e) => setField('operatingHours', e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>FSSAI Licence Reference (Masked Placeholder)</label>
                <input value={form.fssaiRef} onChange={(e) => setField('fssaiRef', e.target.value)} className={inputCls} placeholder="FSSAI-****-1204" />
              </div>
            </div>
          )}

          {normalizedRole === 'receiver' && (
            <div className="grid grid-cols-1 gap-4 border-t border-[#E5C66A]/15 pt-5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Organization Type</label>
                <select value={form.organizationType} onChange={(e) => setField('organizationType', e.target.value)} className={inputCls}>
                  {['NGO', 'Charitable Trust', 'Shelter', 'Community Kitchen'].map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Registration Number (Masked Placeholder)</label>
                <input value={form.regRef} onChange={(e) => setField('regRef', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>NGO Darpan ID (Optional Masked)</label>
                <input value={form.darpanRef} onChange={(e) => setField('darpanRef', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Beneficiaries Served</label>
                <input type="number" value={form.beneficiariesServed} onChange={(e) => setField('beneficiariesServed', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Daily Food Requirement (kg)</label>
                <input type="number" value={form.dailyFoodRequirementKg} onChange={(e) => setField('dailyFoodRequirementKg', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Max Receiving Capacity (kg)</label>
                <input type="number" value={form.maxCapacityKg} onChange={(e) => setField('maxCapacityKg', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Dietary Requirements</label>
                <input value={form.dietaryRequirements} onChange={(e) => setField('dietaryRequirements', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Branches Count</label>
                <input type="number" min={1} value={form.branchesCount} onChange={(e) => setField('branchesCount', e.target.value)} className={inputCls} />
              </div>
              <div className="flex flex-wrap gap-6 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82">
                  <input type="checkbox" checked={form.storageAvailable} onChange={(e) => setField('storageAvailable', e.target.checked)} className="accent-[#E5C66A]" />
                  Dry Storage Available
                </label>
                <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82">
                  <input type="checkbox" checked={form.refrigerationAvailable} onChange={(e) => setField('refrigerationAvailable', e.target.checked)} className="accent-[#E5C66A]" />
                  Refrigeration Available
                </label>
              </div>
            </div>
          )}

          {normalizedRole === 'delivery' && (
            <div className="grid grid-cols-1 gap-4 border-t border-[#E5C66A]/15 pt-5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Onboarding Type</label>
                <select value={form.onboardingType} onChange={(e) => setField('onboardingType', e.target.value)} className={inputCls}>
                  <option>Individual gig worker</option>
                  <option>Fleet or transport company</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Vehicle Type</label>
                <select value={form.vehicleType} onChange={(e) => setField('vehicleType', e.target.value)} className={inputCls}>
                  {['Electric Scooter', 'Two-Wheeler', 'Cargo Cycle', 'Mini Van', 'Refrigerated Van'].map((v) => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Service Area</label>
                <input value={form.serviceArea} onChange={(e) => setField('serviceArea', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Preferred Hours</label>
                <input value={form.preferredHours} onChange={(e) => setField('preferredHours', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Vehicle Reg (Masked Placeholder)</label>
                <input value={form.vehicleRegRef} onChange={(e) => setField('vehicleRegRef', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Driving Licence (Masked Placeholder)</label>
                <input value={form.licenceRef} onChange={(e) => setField('licenceRef', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Vehicle Capacity (kg)</label>
                <input type="number" value={form.vehicleCapacityKg} onChange={(e) => setField('vehicleCapacityKg', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Payout Placeholder (No Real Bank Details)</label>
                <input value={form.payoutPlaceholder} onChange={(e) => setField('payoutPlaceholder', e.target.value)} className={inputCls} />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82 sm:col-span-2">
                <input type="checkbox" checked={form.insulatedCarrier} onChange={(e) => setField('insulatedCarrier', e.target.checked)} className="accent-[#E5C66A]" />
                Insulated Food Carrier Available
              </label>
            </div>
          )}

          {/* Document upload placeholders */}
          <div className="border-t border-[#E5C66A]/15 pt-5">
            <p className={labelCls}>Trust & Safety Verification Document Placeholders</p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5C66A]/35 bg-[#02422A]/25 px-4 py-6 text-center transition-colors hover:border-[#F5D98C]">
              <FileUp className="mb-2 h-6 w-6 text-[#E5C66A]" />
              <span className="text-xs font-medium text-[#FFF1C7]">Click to attach mock PDF/JPG filenames (files stay local — never uploaded)</span>
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setDocFiles(files);
                  setDocNames(files.map((f) => f.name));
                }}
              />
            </label>
            {docNames.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {docNames.map((n) => (
                  <span key={n} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/12 px-3 py-1 text-[11px] text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {n}
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#FFF1C7]/78">
            <input type="checkbox" checked={form.terms} onChange={(e) => setField('terms', e.target.checked)} className="mt-0.5 accent-[#E5C66A]" />
            <span>
              I agree to NourishLoop’s Terms & Conditions and acknowledge that active participation requires Admin Trust & Safety verification.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <Link to="/login" className="text-xs text-[#FFF1C7]/68 hover:text-[#F5D98C]">
              Already have an account? Login
            </Link>
            <button type="submit" className={`${primaryBtnCls} px-7 py-3`}>
              Submit Registration & Continue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
