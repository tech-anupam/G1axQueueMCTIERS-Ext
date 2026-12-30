import { EXTENSION_NAME, GITHUB_URL, INSTAGRAM_URL } from './defaults';

let popupBannerLogged = false;

export function logBrandBanner(contextLabel: 'Discord Content Script' | 'Extension Popup', engineHint?: string): void {
  if (contextLabel === 'Extension Popup') {
    if (popupBannerLogged) return;
    popupBannerLogged = true;
  }

  console.log(
    `%c${EXTENSION_NAME}%c LOADED `,
    'color: #4E46DC; font-size: 24px; font-weight: 800; font-family: "Figtree", "Segoe UI", sans-serif; letter-spacing: -0.5px; text-shadow: 0 2px 10px rgba(78,70,220,0.22);',
    'background: #1F7F77; color: #FFFFFF; font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 999px; margin-left: 8px; vertical-align: middle;',
  );
  console.log(
    `%cMade by %c@tech.anupam (Instagram)%c  •  %cgithub.com/tech-anupam%c\n%c${contextLabel} • v1.0.0${engineHint ? ` • ${engineHint}` : ''}\n%cInstagram: ${INSTAGRAM_URL}  |  GitHub: ${GITHUB_URL}`,
    'color: #4E505B; font-size: 13px; font-weight: 600;',
    'color: #C84B2F; font-size: 13px; font-weight: 700;',
    'color: #8A8D99; font-size: 13px;',
    'color: #463ECF; font-size: 13px; font-weight: 700;',
    '',
    'color: #606370; font-size: 11.5px; font-weight: 500;',
    'color: #7D808E; font-size: 11px;',
  );
}

export function logEngineEvent(kind: 'start' | 'stop' | 'click', detail: string): void {
  if (kind === 'start') {
    console.log(
      `%c G1axQueue %c RUNNING %c ${detail}`,
      'background: #4E46DC; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 4px 0 0 4px;',
      'background: #1F7F77; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 0 4px 4px 0;',
      'color: #1F7F77; font-size: 12px; font-weight: 600;',
    );
  } else if (kind === 'stop') {
    console.log(
      `%c G1axQueue %c STOPPED %c ${detail}`,
      'background: #4E46DC; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 4px 0 0 4px;',
      'background: #C84B2F; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 0 4px 4px 0;',
      'color: #C84B2F; font-size: 12px; font-weight: 600;',
    );
  } else {
    console.log(
      `%c G1axQueue %c CLICKED %c ${detail}`,
      'background: #4E46DC; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 4px 0 0 4px;',
      'background: #135D56; color: #FFFFFF; font-weight: 700; font-size: 11px; padding: 2px 6px; border-radius: 0 4px 4px 0;',
      'color: #135D56; font-size: 12px; font-weight: 700;',
    );
  }
}
