import { withMetrics } from './metrics.mjs';

export default {
  github: 'byrodi',
  strict: true,
  exclude: ['byrodi'],
  brand: './rodi.svg',
  profile: {
    name: 'Rodion Masalov',
    role: 'Developer',
    intro: 'I build games, mods and developer tools.',
    about:
      'I like giving players more control. Sometimes that means sharing an entire loadout with a short code. Sometimes it means writing a program to steer a fishing boat.',
    links: [
      {
        label: 'GitHub',
        text: '@byrodi',
        url: 'https://github.com/byrodi',
      },
      {
        label: 'Telegram',
        text: '@rodionmasalov',
        url: 'https://t.me/rodionmasalov',
      },
      {
        label: 'Discord',
        text: 'Profile',
        url: 'https://discord.com/users/276638793895772170',
      },
    ],
  },
  async enrich(feed, { previous } = {}) {
    return withMetrics(feed, { previous });
  },
};
