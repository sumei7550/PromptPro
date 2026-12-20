import type { SupportedLocale } from "@/content/locales";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { chromeWebStoreUrl } from "@/lib/chrome-web-store";
import styles from "./pricing-page.module.css";

const copy = {
  en: {
    title: "PromptPro pricing",
    intro: "Improve prompts and reuse templates for free.",
    free: "Free",
    freeDetails: ["5 AI prompt improvements per 7-day period", "Bilingual template library", "Personal templates and local history"],
    install: "Add to Chrome",
    pro: "Pro",
    proStatus: "Coming soon",
    proDescription: "Paid upgrades are not available yet. You can keep using the free plan.",
    help: "Get help",
  },
  "zh-CN": {
    title: "PromptPro 定价",
    intro: "免费优化提示词并使用双语模板。",
    free: "免费版",
    freeDetails: ["每 7 天可免费使用 5 次 AI 优化", "双语提示词模板库", "个人模板与本地历史"],
    install: "添加到 Chrome",
    pro: "Pro 版",
    proStatus: "即将推出",
    proDescription: "付费升级尚未开放，你可以继续使用免费版。",
    help: "获取帮助",
  },
};

export function PricingPage({ locale }: { locale: SupportedLocale }) {
  const content = copy[locale];
  const helpHref = locale === "en" ? "/help" : "/zh-CN/help";

  return <main id="main-content">
    <section className={styles.hero}>
      <Container>
        <h1>{content.title}</h1>
        <p>{content.intro}</p>
      </Container>
    </section>
    <Section>
      <div className={styles.plans}>
        <Card className={styles.plan}>
          <h2>{content.free}</h2>
          <ul>{content.freeDetails.map((item) => <li key={item}>{item}</li>)}</ul>
          <Button href={chromeWebStoreUrl}>{content.install}</Button>
        </Card>
        <Card className={styles.plan}>
          <h2>{content.pro}</h2>
          <p className={styles.status}>{content.proStatus}</p>
          <p>{content.proDescription}</p>
          <Button href={helpHref} variant="secondary">{content.help}</Button>
        </Card>
      </div>
    </Section>
  </main>;
}
