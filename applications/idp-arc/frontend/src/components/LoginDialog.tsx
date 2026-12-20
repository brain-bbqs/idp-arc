import { useState, type FormEvent } from 'react'
import { Box, Button, Checkbox, CircularProgress, Dialog, Divider, FormControlLabel, IconButton, Link, Stack, TextField, Typography } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined'
import CloseIcon from '@mui/icons-material/Close'
import { useTranslation } from 'react-i18next'

import { EMBER_WEB_URL, emberAuth, OSB_ENABLED, UPLOAD_BACKEND } from '../app/container'
import { UserFacingError } from '../core/userMessages'
import { markLoginDialogReturn, OsbUnreachable, takeLoginDialogReturn } from './loginReturn'

export interface LoginDialogProps {
  open: boolean
  onClose: () => void
  /** Opens OSB's (Keycloak) login popup; `onEnded` when it closes without completing (completing
   *  reloads the page). Resolves to how to stop waiting, or null after a full-page redirect;
   *  rejects with OsbUnreachable when Keycloak doesn't answer. */
  onOsbLogin: (onEnded: () => void) => Promise<{ cancel: () => void } | null>
  osbSignedIn: boolean
  /** EMBER-DANDI accepted the pasted API key. */
  onEmberSignedIn: () => void
}

/**
 * The two logins IDP needs, each with its own flow: EMBER-DANDI, where the researcher's data is
 * uploaded (they paste their EMBER-DANDI API key, as in Neurosift and NWB GUIDE), and Open Source
 * Brain, where it is analysed (the Keycloak popup, which reloads the page, so the dialog reopens on
 * return: loginReturn.ts). A row that is signed in shows a check instead of its number, and
 * "Logged in" instead of its button.
 */
export default function LoginDialog({ open, onClose, onOsbLogin, osbSignedIn, onEmberSignedIn }: LoginDialogProps) {
  const { t } = useTranslation('landingPage')
  const [emberKey, setEmberKey] = useState('')
  const [emberRemember, setEmberRemember] = useState(true)
  const [emberChecking, setEmberChecking] = useState(false)
  const [emberError, setEmberError] = useState('')
  const [osbWait, setOsbWait] = useState<{ cancel: () => void } | null>(null)
  const [osbError, setOsbError] = useState('')

  const loginToOsb = async () => {
    setOsbError('')
    markLoginDialogReturn()
    try {
      setOsbWait(await onOsbLogin(() => setOsbWait(null)))
    } catch (err) {
      // The page stays, so there is no dialog to reopen.
      takeLoginDialogReturn()
      console.error('OSB sign-in could not start', err)
      setOsbError(err instanceof OsbUnreachable ? t('loginDialog.osbUnreachable') : err instanceof Error ? err.message : String(err))
    }
  }

  /** Checks the pasted API key with EMBER-DANDI and keeps it when EMBER accepts it. */
  const loginToEmber = async () => {
    if (emberChecking) return
    setEmberError('')
    setEmberChecking(true)
    try {
      await emberAuth.connect(emberKey, emberRemember)
      setEmberKey('')
      onEmberSignedIn()
    } catch (err) {
      console.error('EMBER-DANDI sign-in failed', err instanceof UserFacingError ? err.details : err)
      setEmberError(err instanceof Error ? err.message : String(err))
    } finally {
      setEmberChecking(false)
    }
  }

  // EMBER-DANDI only when uploads go there (UPLOAD_BACKEND); the bucket needs OSB's login alone.
  const usesEmber = UPLOAD_BACKEND === 'ember'
  const rows = [
    ...(usesEmber ? [{
      title: t('loginDialog.emberTitle'), description: t('loginDialog.emberDescription'),
      unavailable: false,
      signedIn: emberAuth.isConnected(),
      login: () => void loginToEmber(),
      waiting: emberChecking ? { cancel: undefined } : null,
      waitingText: t('loginDialog.emberChecking'),
      error: emberError,
      apiKey: true,
    }] : []),
    {
      title: t('loginDialog.osbTitle'),
      // OSB turned off in this build (OSB_ENABLED): said in its row, which has no Login button.
      description: t(OSB_ENABLED ? 'loginDialog.osbDescription' : 'loginDialog.osbDisabled'),
      unavailable: !OSB_ENABLED,
      signedIn: osbSignedIn,
      login: () => void loginToOsb(),
      waiting: osbWait,
      waitingText: t('loginDialog.osbWaiting'),
      error: osbError,
      apiKey: false,
    },
  ].map((row, i) => ({ ...row, n: String(i + 1).padStart(2, '0') }))

  const text = { fontFamily: 'Inter, sans-serif', fontSize: '12px', lineHeight: '16px' }
  const button = { ...text, textTransform: 'none', borderRadius: 0, px: 1.25, py: 0.5, minWidth: 0, flexShrink: 0, gap: 0.5 }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            bgcolor: '#1F1F1F',
            backgroundImage: 'none',
            width: 550,
            maxWidth: 'calc(100vw - 32px)',
            p: '24px',
            m: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0px 14px 30px 0px #0000001A, 0px 54px 54px 0px #00000017',
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
        <Stack sx={{ gap: 0.5 }}>
          <Typography component="h2" sx={{ fontFamily: '"Adriane Text", serif', fontSize: '20px', lineHeight: '28px', color: '#FFFFFF' }}>
            {t('loginDialog.title')}
          </Typography>
          <Typography sx={{ ...text, color: '#FFFFFF99' }}>{t('loginDialog.subtitle')}</Typography>
        </Stack>
        <IconButton aria-label={t('loginDialog.close')} onClick={onClose} size="small" sx={{ m: -0.5, color: '#FFFFFF99' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ borderLeft: '1px solid #6B3F38', bgcolor: '#FFFFFF05', px: 1.25, py: 1.5 }}>
        <Typography sx={{ ...text, color: '#FFFFFF' }}>{t(usesEmber ? 'loginDialog.notice' : 'loginDialog.noticeOsbOnly')}</Typography>
      </Box>

      <Stack divider={<Divider flexItem sx={{ borderColor: '#FFFFFF14' }} />}>
        {rows.map((row) => (
          <Stack key={row.n} direction="row" sx={{ py: 2, gap: 2, alignItems: 'flex-start' }}>
            <Box sx={{ width: 20, display: 'flex', justifyContent: 'center', pt: '1px' }}>
              {row.signedIn
                ? <CheckCircleOutlineIcon sx={{ fontSize: 14, color: 'success.main' }} aria-label={t('loginDialog.signedIn')} />
                : <Typography sx={{ ...text, color: '#FFFFFFB3' }}>{row.n}</Typography>}
            </Box>
            <Stack sx={{ flex: 1, gap: 1, minWidth: 0 }}>
              <Typography sx={{ ...text, fontWeight: 500, color: '#FFFFFF' }}>{row.title}</Typography>
              <Typography sx={{ ...text, color: '#FFFFFFB3' }}>{row.description}</Typography>
              {row.apiKey && !row.signedIn && (
                <Stack
                  component="form"
                  sx={{ gap: 1 }}
                  onSubmit={(e: FormEvent) => { e.preventDefault(); row.login() }}
                >
                  <Typography sx={{ ...text, color: '#FFFFFFB3' }}>
                    {t('loginDialog.emberKeyHelpBefore')}
                    <Link href={EMBER_WEB_URL} target="_blank" rel="noopener noreferrer" sx={{ ...text, color: '#FFFFFF', verticalAlign: 'baseline' }}>
                      {t('loginDialog.emberKeyHelpLink')}
                    </Link>
                    {t('loginDialog.emberKeyHelpAfter')}
                  </Typography>
                  <TextField
                    type="password"
                    size="small"
                    value={emberKey}
                    onChange={(e) => setEmberKey(e.target.value)}
                    placeholder={t('loginDialog.emberKeyPlaceholder')}
                    autoComplete="off"
                    slotProps={{
                      htmlInput: { 'aria-label': t('loginDialog.emberKeyLabel'), spellCheck: false, style: { ...text, padding: '6px 8px' } },
                    }}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0 } }}
                  />
                  <FormControlLabel
                    control={<Checkbox size="small" checked={emberRemember} onChange={(e) => setEmberRemember(e.target.checked)} sx={{ p: 0.5 }} />}
                    label={<Typography sx={{ ...text, color: '#FFFFFFB3' }}>{t('loginDialog.emberRemember')}</Typography>}
                    sx={{ ml: -0.5 }}
                  />
                </Stack>
              )}
              {row.waiting && (
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                  <CircularProgress size={12} />
                  <Typography sx={{ ...text, color: '#FFFFFFB3' }}>{row.waitingText}</Typography>
                </Stack>
              )}
              {row.error && <Typography sx={{ ...text, color: 'error.main' }}>{row.error}</Typography>}
            </Stack>
            {row.unavailable ? null : row.signedIn ? (
              <Typography sx={{ ...text, color: '#FFFFFFB3', py: 0.5, flexShrink: 0 }}>{t('loginDialog.loggedIn')}</Typography>
            ) : row.waiting?.cancel ? (
              <Button variant="outlined" onClick={row.waiting.cancel} sx={button}>{t('loginDialog.cancel')}</Button>
            ) : (
              <Button
                variant="contained"
                onClick={row.login}
                disabled={!!row.waiting}
                endIcon={<ArrowForwardIcon sx={{ fontSize: '14px !important' }} />}
                sx={button}
              >
                {t('loginDialog.login')}
              </Button>
            )}
          </Stack>
        ))}
      </Stack>
    </Dialog>
  )
}
