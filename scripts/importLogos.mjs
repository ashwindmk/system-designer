// Writes src/ui/shapes/logoArt.ts from the CC0 collection https://github.com/gilbarbara/logos.
//
//   npm pack @iconify-json/logos && tar xzf iconify-json-logos-*.tgz
//   node scripts/importLogos.mjs package/icons.json
//
// To add a logo, list it here, in LOGO_NAMES (iconNames.ts) and in LOGO_SET (logoSet.ts).
import { readFileSync, writeFileSync } from 'node:fs';

/** Name in the app: name in the collection. */
const LOGOS = {
  aws: 'aws',
  awsApiGateway: 'aws-api-gateway',
  awsAurora: 'aws-aurora',
  awsCloudfront: 'aws-cloudfront',
  awsCloudwatch: 'aws-cloudwatch',
  awsCognito: 'aws-cognito',
  awsDynamodb: 'aws-dynamodb',
  awsEc2: 'aws-ec2',
  awsEcs: 'aws-ecs',
  awsEks: 'aws-eks',
  awsElasticache: 'aws-elasticache',
  awsElb: 'aws-elb',
  awsEventbridge: 'aws-eventbridge',
  awsFargate: 'aws-fargate',
  awsIam: 'aws-iam',
  awsKinesis: 'aws-kinesis',
  awsKms: 'aws-kms',
  awsLambda: 'aws-lambda',
  awsRds: 'aws-rds',
  awsRedshift: 'aws-redshift',
  awsRoute53: 'aws-route53',
  awsS3: 'aws-s3',
  awsSecretsManager: 'aws-secrets-manager',
  awsSes: 'aws-ses',
  awsSns: 'aws-sns',
  awsSqs: 'aws-sqs',
  awsStepFunctions: 'aws-step-functions',
  awsVpc: 'aws-vpc',
  awsWaf: 'aws-waf',
  azure: 'microsoft-azure',
  googleCloud: 'google-cloud',
  googleCloudFunctions: 'google-cloud-functions',
  googleCloudRun: 'google-cloud-run',
  cloudflare: 'cloudflare-icon',
  vercel: 'vercel-icon',
  netlify: 'netlify-icon',
  firebase: 'firebase-icon',
  supabase: 'supabase-icon',
  redis: 'redis',
  memcached: 'memcached',
  kafka: 'kafka-icon',
  rabbitmq: 'rabbitmq-icon',
  nats: 'nats-icon',
  sqlite: 'sqlite',
  postgresql: 'postgresql',
  mysql: 'mysql-icon',
  mariadb: 'mariadb-icon',
  mongodb: 'mongodb-icon',
  elasticsearch: 'elasticsearch',
  snowflake: 'snowflake-icon',
  nginx: 'nginx',
  docker: 'docker-icon',
  kubernetes: 'kubernetes',
  terraform: 'terraform-icon',
  vault: 'vault-icon',
  consul: 'consul',
  github: 'github-icon',
  githubActions: 'github-actions',
  prometheus: 'prometheus',
  grafana: 'grafana',
  kibana: 'kibana',
  datadog: 'datadog-icon',
  sentry: 'sentry-icon',
  graphql: 'graphql',
  airflow: 'airflow-icon',
  android: 'android-icon',
  apple: 'apple',
  chrome: 'chrome',
  react: 'react',
  angular: 'angular-icon',
  vue: 'vue',
  nextjs: 'nextjs-icon',
  nodejs: 'nodejs-icon',
  python: 'python',
  java: 'java',
  go: 'go',
  kotlin: 'kotlin-icon',
  spring: 'spring-icon',
  django: 'django-icon',
  stripe: 'stripe',
  slack: 'slack-icon',
  auth0: 'auth0-icon',
  okta: 'okta-icon',
  twilio: 'twilio-icon',
  openai: 'openai-icon',
  claude: 'claude-icon',
};

/** The name beside the SQLite symbol would leave both too small to see. */
const SYMBOL_ONLY = { sqlite: { viewBox: '0 0 206 228', without: 1 } };

/** Anything else, such as a script or an outside image, stops the import. */
const TAGS = new Set(
  'circle clipPath defs ellipse g linearGradient mask path polygon radialGradient rect stop use'.split(
    ' ',
  ),
);
const TAG = /<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;

const toReactName = (name) =>
  name.replace('xlink:href', 'href').replace(/-(\w)/g, (_, letter) => letter.toUpperCase());

/** IDs are shared by the whole page, so each logo's own start with its name. */
const withPrefix = (value, logo) =>
  value
    .replace(/url\(#([^)]+)\)/g, `url(#${logo}-$1)`)
    .replace(/^#(?![\da-f]{3,8}$)/i, `#${logo}-`);

/** Two decimals are plenty for drawings hundreds of units wide. Whole numbers may be arc flags. */
const shorten = (value) => value.replace(/(\.\d\d)\d+/g, '$1');

function toElements(body, logo, isLarge) {
  if (body.replace(TAG, '').trim()) throw new Error(`${logo}: unexpected content`);
  const root = [];
  const open = [root];
  for (const [, isEnd, tag, attributes, isEmpty] of body.matchAll(TAG)) {
    if (isEnd) {
      open.pop();
      continue;
    }
    if (!TAGS.has(tag)) throw new Error(`${logo}: <${tag}> is not allowed`);
    const props = {};
    for (const [, name, value] of attributes.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      if (name === 'style' || name.startsWith('on')) throw new Error(`${logo}: ${name}`);
      const isHref = name.endsWith('href');
      if (isHref && !value.startsWith('#')) throw new Error(`${logo}: outside link`);
      if (name === 'id') props.id = `${logo}-${value}`;
      else if (name === 'd' && isLarge) props.d = shorten(value);
      else
        props[toReactName(name)] = isHref ? `#${logo}-${value.slice(1)}` : withPrefix(value, logo);
    }
    const element = [tag, props];
    open.at(-1).push(element);
    if (!isEmpty) open.push(element);
  }
  return root;
}

const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/importLogos.mjs <icons.json>');
const {
  icons,
  width: defaultWidth = 16,
  height: defaultHeight = 16,
} = JSON.parse(readFileSync(source, 'utf8'));

const lines = Object.entries(LOGOS).map(([logo, name]) => {
  const icon = icons[name];
  if (!icon) throw new Error(`${name} is not in the collection`);
  const { body, width = defaultWidth, height = defaultHeight } = icon;
  const symbol = SYMBOL_ONLY[logo];
  const art = {
    viewBox: symbol?.viewBox ?? `0 0 ${width} ${height}`,
    elements: toElements(body, logo, width >= 100).filter((_, index) => index !== symbol?.without),
  };
  return `  ${logo}: ${JSON.stringify(art)},`;
});

const header = `// Generated by scripts/importLogos.mjs from https://github.com/gilbarbara/logos (CC0). Do not edit.
import type { LogoName } from '../../domain/model/iconNames';

/** Tag, attributes, children. */
export type LogoElement = readonly [string, Readonly<Record<string, string>>, ...LogoElement[]];

export interface LogoArt {
  readonly viewBox: string;
  readonly elements: readonly LogoElement[];
}

export const LOGO_ART: Readonly<Record<LogoName, LogoArt>> = {
`;
writeFileSync(
  new URL('../src/ui/shapes/logoArt.ts', import.meta.url),
  `${header}${lines.join('\n')}\n};\n`,
);
