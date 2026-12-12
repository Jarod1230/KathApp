import { useState, type FormEvent } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  LOCATION_PRECISIONS,
  RECOGNITION_AUTHORITIES,
  RECOGNITION_STANDINGS,
  RECOGNITION_TRACKS,
  type PublicEntityKind,
  type PublishStatus,
  type RecognitionAuthority,
  type RecognitionStanding,
  type RecognitionTrack,
  type Role,
  type SuggestionCreateRequest,
  type SuggestionEntityPayloadV1,
  type SuggestionPayloadV1,
} from '@kathapp/shared';
import {
  buildLocationFields,
  buildRecognitionPayload,
} from '../lib/suggestionPayload';
import { ApiError, createSuggestion } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  Banner,
  Button,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
} from '../components';
import { sanitizeContentLocale } from '../lib/contentLocale';
import {
  AuthErrorBanner,
  GateFailureList,
  GenericErrorBanner,
  classifyApiError,
} from '../lib/suggestionUi';

type SuggestKind = PublicEntityKind | 'recognition';
const ENTITY_TYPES: SuggestKind[] = ['saint', 'miracle', 'source', 'recognition'];

function isSuggestKind(value: unknown): value is SuggestKind {
  return typeof value === 'string' && (ENTITY_TYPES as string[]).includes(value);
}
// Suggestions, not an exhaustive list: the field accepts any tag (Contract-v1
// treats ContentLocale as an open string, and Latin sources are the point).
const CONTENT_LOCALE_SUGGESTIONS = ['de', 'en', 'la'] as const;
const DEV_ROLES: Role[] = ['contributor', 'reviewer', 'admin'];

function labelFieldFor(kind: PublicEntityKind): string {
  return kind === 'saint' ? 'name' : 'title';
}

function bodyFieldFor(kind: PublicEntityKind): string {
  if (kind === 'saint') return 'shortBio';
  if (kind === 'miracle') return 'summary';
  return 'notes';
}

export function SuggestPage() {
  const { t, i18n } = useTranslation('suggest');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const navigate = useNavigate();
  const { user, ready, login } = useAuth();

  const [loginEmail, setLoginEmail] = useState('');
  const [loginRole, setLoginRole] = useState<Role>('contributor');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const [entityType, setEntityType] = useState<SuggestKind>(
    isSuggestKind(search.kind) ? search.kind : 'saint',
  );
  const [miracleId, setMiracleId] = useState(
    typeof search.miracleId === 'string' ? search.miracleId : '',
  );
  const [track, setTrack] = useState<RecognitionTrack>('alleged_phenomenon');
  const [standing, setStanding] = useState<RecognitionStanding>('under_examination');
  const [authorityLevel, setAuthorityLevel] = useState<RecognitionAuthority | ''>('');
  const [determination, setDetermination] = useState('');
  const [decidedOn, setDecidedOn] = useState('');
  const [authority, setAuthority] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [precision, setPrecision] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [contentLocale, setContentLocale] = useState<string>('de');
  const [label, setLabel] = useState('');
  const [body, setBody] = useState('');
  const [publishStatus, setPublishStatus] = useState<PublishStatus>('draft');
  const [sourceId, setSourceId] = useState('');
  const [locus, setLocus] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [excerptLatin, setExcerptLatin] = useState('');
  const [relatedSaintId, setRelatedSaintId] = useState('');
  const [sourceLanguage, setSourceLanguage] = useState('la');
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorKind, setFormErrorKind] = useState<'auth' | 'gates' | 'other' | null>(null);
  const [gateCodes, setGateCodes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function onDevLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      await login(loginEmail, loginRole);
    } catch (err) {
      setLoginError(
        err instanceof ApiError ? err.message : t('login.error'),
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormErrorKind(null);
    setGateCodes([]);

    if (entityType === 'recognition') {
      const { payload, errors } = buildRecognitionPayload({
        miracleId,
        track,
        standing,
        determination,
        decidedOn,
        authority,
        authorityLevel,
        contentLocale,
        status: publishStatus,
        sourceId,
        locus,
        excerpt,
        excerptLatin,
      });
      if (!payload) {
        setFormErrorKind('other');
        setFormError(errors.map((code) => t(`form.recognition.errors.${code}`)).join(' '));
        return;
      }
      await submit(payload);
      return;
    }

    const trimmedLabel = label.trim();
    const trimmedBody = body.trim();
    if (!trimmedLabel) {
      setFormError(t('form.validation.labelRequired'));
      return;
    }
    if (entityType === 'source' && !sourceLanguage.trim()) {
      setFormError(t('form.validation.languageRequired'));
      return;
    }

    const location =
      entityType === 'miracle'
        ? buildLocationFields({ latitude, longitude, precision, countryCode })
        : { fields: {}, errors: [] };
    if (location.errors.length > 0) {
      setFormErrorKind('other');
      setFormError(
        location.errors.map((code) => t(`form.location.errors.${code}`)).join(' '),
      );
      return;
    }

    const payload: SuggestionEntityPayloadV1 = {
      kind: 'entity',
      op: 'create',
      entityType,
      fields: {
        status: publishStatus,
        ...(entityType === 'source'
          ? { language: sourceLanguage.trim() }
          : {}),
        ...location.fields,
      },
      translations: [
        {
          locale: contentLocale,
          field: labelFieldFor(entityType),
          value: trimmedLabel,
        },
        ...(trimmedBody
          ? [
              {
                locale: contentLocale,
                field: bodyFieldFor(entityType),
                value: trimmedBody,
              },
            ]
          : []),
        ...(entityType === 'miracle' && placeName.trim()
          ? [{ locale: contentLocale, field: 'placeName', value: placeName.trim() }]
          : []),
      ],
    };

    if (sourceId.trim() || locus.trim()) {
      if (!sourceId.trim() || !locus.trim()) {
        setFormError(t('form.validation.citationIncomplete'));
        return;
      }
      payload.citations = [
        {
          sourceId: sourceId.trim(),
          locus: locus.trim(),
          excerpt: excerpt.trim() || null,
          excerptLatin: excerptLatin.trim() || null,
        },
      ];
    }

    if (entityType === 'miracle' && relatedSaintId.trim()) {
      payload.edges = [
        {
          type: 'saint_miracle',
          relatedId: relatedSaintId.trim(),
          direction: 'to',
        },
      ];
    }

    await submit(payload);
  }

  async function submit(payload: SuggestionPayloadV1) {
    const request: SuggestionCreateRequest = {
      schemaVersion: 1,
      payload,
    };

    setSubmitting(true);
    try {
      const created = await createSuggestion(request);
      void navigate({
        to: '/$locale/suggestions/$id',
        params: { locale, id: created.id },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        const classified = classifyApiError(err);
        if (classified.kind === 'auth') {
          setFormErrorKind('auth');
          setFormError(
            err.status === 401
              ? t('errors.unauthorized')
              : t('errors.forbidden'),
          );
        } else if (classified.kind === 'gates') {
          setFormErrorKind('gates');
          setFormError(t('errors.gatesFailed'));
          setGateCodes(classified.gates);
        } else {
          setFormErrorKind('other');
          setFormError(classified.message || t('form.error'));
        }
      } else {
        setFormErrorKind('other');
        setFormError(t('form.error'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <section className="space-y-4">
        <p className="text-sm text-muted">{t('login.loading')}</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="flex flex-col gap-5">
        <PageHeader title={t('form.title')} />
        <p className="text-muted">{t('login.required')}</p>
        <form
          className="card flex max-w-lg flex-col gap-4 p-5 md:p-6"
          onSubmit={onDevLogin}
        >
          <TextField
            label={t('login.email')}
            type="email"
            required
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            autoComplete="username"
          />
          <SelectField
            label={t('login.role')}
            value={loginRole}
            onChange={(e) => setLoginRole(e.target.value as Role)}
          >
            {DEV_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SelectField>
          {loginError && <Banner tone="error">{loginError}</Banner>}
          <Button type="submit" busy={loginBusy} className="self-start">
            {loginBusy ? t('login.busy') : t('login.submit')}
          </Button>
        </form>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeader title={t('form.title')} />
      <p className="text-sm text-muted">
        {t('form.signedInAs', { email: user.email, role: user.role })}
      </p>
      <form
        className="max-w-lg space-y-4 rounded-lg border border-border bg-surface p-4 shadow-elev-1 md:p-6"
        onSubmit={onSubmit}
      >
        <SelectField label={t('form.entityType')}
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as SuggestKind)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          >
            {ENTITY_TYPES.map((k) => (
              <option key={k} value={k}>
                {t(`form.entityTypes.${k}`)}
              </option>
            ))}
          </SelectField>

        <div>
          <TextField
            label={t('form.contentLocale')}
            hint={t('form.contentLocaleHint')}
            value={contentLocale}
            onChange={(e) => setContentLocale(e.target.value)}
            onBlur={(e) =>
              setContentLocale(sanitizeContentLocale(e.target.value, 'de'))
            }
            list="content-locale-options"
            required
          />
          <datalist id="content-locale-options">
            {CONTENT_LOCALE_SUGGESTIONS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>

        {entityType !== 'recognition' && (
          <>
            <TextField label={t('form.label')}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required />

            <TextAreaField label={t('form.body')}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4} />
          </>
        )}

        {entityType === 'recognition' && (
          <fieldset className="space-y-3 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-medium">
              {t('form.recognition.legend')}
            </legend>
            <p className="text-xs text-muted">{t('form.recognition.hint')}</p>
            <TextField label={t('form.recognition.miracleId')}
                value={miracleId}
                onChange={(e) => setMiracleId(e.target.value)}
                required />
            <SelectField label={t('form.recognition.track')}
                value={track}
                onChange={(e) => setTrack(e.target.value as RecognitionTrack)}>
              {RECOGNITION_TRACKS.map((v) => (
                <option key={v} value={v}>{t(`entity:track.${v}`)}</option>
              ))}
            </SelectField>
            <SelectField label={t('form.recognition.standing')}
                value={standing}
                onChange={(e) => setStanding(e.target.value as RecognitionStanding)}>
              {RECOGNITION_STANDINGS.map((v) => (
                <option key={v} value={v}>{t(`entity:standing.${v}`)}</option>
              ))}
            </SelectField>
            <SelectField label={t('form.recognition.authorityLevel')}
                value={authorityLevel}
                onChange={(e) => setAuthorityLevel(e.target.value as RecognitionAuthority | '')}>
              <option value="">{t('form.recognition.authorityLevelNone')}</option>
              {RECOGNITION_AUTHORITIES.map((v) => (
                <option key={v} value={v}>{t(`entity:authorityLevel.${v}`)}</option>
              ))}
            </SelectField>
            <TextField label={t('form.recognition.determination')}
                hint={t('form.recognition.determinationHint')}
                value={determination}
                onChange={(e) => setDetermination(e.target.value)} />
            <TextField label={t('form.recognition.authority')}
                value={authority}
                onChange={(e) => setAuthority(e.target.value)} />
            <TextField label={t('form.recognition.decidedOn')}
                value={decidedOn}
                onChange={(e) => setDecidedOn(e.target.value)} />
          </fieldset>
        )}

        {entityType === 'miracle' && (
          <fieldset className="space-y-3 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-medium">
              {t('form.location.legend')}
            </legend>
            <TextField label={t('form.location.placeName')}
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label={t('form.location.latitude')}
                  inputMode="decimal"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)} />
              <TextField label={t('form.location.longitude')}
                  inputMode="decimal"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)} />
            </div>
            <SelectField label={t('form.location.precision')}
                value={precision}
                onChange={(e) => setPrecision(e.target.value)}>
              <option value="">{t('form.location.precisionNone')}</option>
              {LOCATION_PRECISIONS.map((v) => (
                <option key={v} value={v}>{t(`entity:precision.${v}`)}</option>
              ))}
            </SelectField>
            <TextField label={t('form.location.countryCode')}
                hint={t('form.location.countryCodeHint')}
                maxLength={2}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)} />
          </fieldset>
        )}

        <SelectField label={t('form.publishStatus')}
            value={publishStatus}
            onChange={(e) =>
              setPublishStatus(e.target.value as PublishStatus)
            }
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          >
            <option value="draft">{t('form.statusDraft')}</option>
            <option value="published">{t('form.statusPublished')}</option>
          </SelectField>

        {entityType === 'source' && (
          <TextField label={t('form.sourceLanguage')}
              value={sourceLanguage}
              onChange={(e) => setSourceLanguage(e.target.value)}
              placeholder="la" />
        )}

        {entityType === 'miracle' && (
          <TextField label={t('form.relatedSaintId')}
              value={relatedSaintId}
              onChange={(e) => setRelatedSaintId(e.target.value)}
              placeholder="uuid" />
        )}

        <fieldset className="space-y-3 rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-medium">
            {entityType === 'recognition'
              ? t('form.citationRequired')
              : t('form.citationOptional')}
          </legend>
          <TextField label={t('form.sourceId')}
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)} />
          <TextField label={t('form.locus')}
              value={locus}
              onChange={(e) => setLocus(e.target.value)} />
          <TextAreaField label={t('form.excerpt')}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={2} />
          <TextAreaField label={t('form.excerptLatin')}
              value={excerptLatin}
              onChange={(e) => setExcerptLatin(e.target.value)}
              rows={2} />
        </fieldset>

        {formErrorKind === 'auth' && formError && (
          <AuthErrorBanner message={formError} />
        )}
        {formErrorKind === 'gates' && gateCodes.length > 0 && (
          <GateFailureList
            title={formError ?? t('errors.gatesFailed')}
            gates={gateCodes}
            labelFor={(code) => t(`gates.${code}`, { defaultValue: code })}
          />
        )}
        {formErrorKind === 'other' && formError && (
          <GenericErrorBanner message={formError} />
        )}

        <Button type="submit" busy={submitting} className="self-start">{submitting ? t('form.submitting') : t('form.submit')}</Button>
      </form>
    </section>
  );
}
