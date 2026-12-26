/** @type {import('next').NextConfig} */
const sharpRuntime = [
  './node_modules/sharp/**/*',
  './node_modules/@img/sharp-linux-x64/**/*',
  './node_modules/@img/sharp-libvips-linux-x64/**/*',
];
const config = {
  outputFileTracingIncludes: {
    '/api/member-visual-review/once': sharpRuntime,
    '/api/queues/first-preview-generation': sharpRuntime,
    '/api/studio-sketch': [...sharpRuntime, './public/novora/novora-wordmark.png'],
    '/api/studio-sketch/jobs': [...sharpRuntime, './public/novora/novora-wordmark.png'],
  },
};
export default config;
