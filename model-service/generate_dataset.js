const fs = require("fs");
const path = require("path");

const topics = [
  { subject: "artificial intelligence", simple: "AI", domain: "technology", verb: "changes how people work and make decisions" },
  { subject: "online education", simple: "online learning", domain: "education", verb: "helps students learn with more flexibility" },
  { subject: "healthy eating", simple: "eating well", domain: "health", verb: "supports energy, focus, and long-term health" },
  { subject: "daily exercise", simple: "regular exercise", domain: "health", verb: "builds strength and helps people manage stress" },
  { subject: "financial literacy", simple: "money knowledge", domain: "personal finance", verb: "helps people make better choices with saving and spending" },
  { subject: "cybersecurity", simple: "online safety", domain: "technology", verb: "protects personal data and digital systems" },
  { subject: "renewable energy", simple: "clean energy", domain: "environment", verb: "reduces pollution and supports sustainable growth" },
  { subject: "public transportation", simple: "public transport", domain: "urban life", verb: "reduces traffic and makes travel easier" },
  { subject: "teamwork", simple: "working together", domain: "workplace", verb: "helps people solve problems and finish tasks faster" },
  { subject: "effective leadership", simple: "good leadership", domain: "workplace", verb: "guides teams and keeps people motivated" },
  { subject: "mental health awareness", simple: "mental health support", domain: "well-being", verb: "helps people ask for help before problems become worse" },
  { subject: "time management", simple: "managing time well", domain: "productivity", verb: "helps people stay organized and reduce pressure" },
  { subject: "reading books", simple: "reading", domain: "personal growth", verb: "improves vocabulary and strengthens thinking" },
  { subject: "digital marketing", simple: "online marketing", domain: "business", verb: "helps businesses reach the right audience" },
  { subject: "small businesses", simple: "local businesses", domain: "economy", verb: "create jobs and support local communities" },
  { subject: "environmental conservation", simple: "protecting nature", domain: "environment", verb: "keeps natural resources available for the future" },
  { subject: "data privacy", simple: "privacy", domain: "technology", verb: "gives people more control over their personal information" },
  { subject: "career development", simple: "career growth", domain: "workplace", verb: "helps people improve skills and find better opportunities" },
  { subject: "creative thinking", simple: "creativity", domain: "learning", verb: "helps people find fresh ideas and better solutions" },
  { subject: "customer service", simple: "customer care", domain: "business", verb: "builds trust and encourages customers to return" },
  { subject: "remote work", simple: "working remotely", domain: "workplace", verb: "gives employees flexibility while changing how teams communicate" },
  { subject: "climate change", simple: "climate change", domain: "environment", verb: "affects communities, weather, food systems, and public health" },
  { subject: "women in leadership", simple: "women leaders", domain: "society", verb: "bring valuable experience and perspective to decision-making" },
  { subject: "waste management", simple: "handling waste properly", domain: "environment", verb: "keeps communities cleaner and reduces pollution" },
  { subject: "smart cities", simple: "smarter cities", domain: "urban life", verb: "use technology to improve transport, safety, and services" }
];

const angles = [
  { ai: "plays a vital role in modern society", human: "matters in everyday life" },
  { ai: "has become an essential component of sustainable development", human: "supports long-term growth when it is used well" },
  { ai: "is a crucial factor in achieving meaningful progress", human: "helps people and communities move forward" },
  { ai: "provides numerous benefits to individuals and organizations", human: "can help both people and organizations in practical ways" },
  { ai: "has significantly transformed the way people live and work", human: "has changed daily life and work in noticeable ways" },
  { ai: "contributes to improved efficiency and better outcomes", human: "can make work easier and results stronger" },
  { ai: "is increasingly important in today's fast-paced world", human: "is becoming more important as life changes quickly" },
  { ai: "creates opportunities for personal and professional growth", human: "opens doors for people to learn, improve, and grow" },
  { ai: "requires careful planning and responsible implementation", human: "works best when people plan carefully and use it responsibly" },
  { ai: "can enhance quality of life when applied effectively", human: "can improve daily life when it is used in the right way" }
];

const contexts = [
  { where: "students", result: "learn with more confidence", example: "a student can use better habits to stay consistent during exam season" },
  { where: "employees", result: "work with more clarity", example: "a team can avoid confusion when goals and responsibilities are clear" },
  { where: "families", result: "make better daily decisions", example: "small changes at home can reduce stress and improve routines" },
  { where: "local communities", result: "solve common problems together", example: "neighbors can support cleaner streets, safer spaces, and better services" },
  { where: "business owners", result: "serve customers more effectively", example: "a shop can improve service by listening to customer feedback" },
  { where: "young professionals", result: "build stronger careers", example: "early skill-building can make future opportunities easier to reach" },
  { where: "teachers", result: "support learners more effectively", example: "clear feedback can help students understand what to improve" },
  { where: "healthcare workers", result: "deliver better support", example: "organized systems can reduce delays and improve patient care" }
];

const openers = [
  "In conclusion, it is important to note that",
  "Furthermore, it can be argued that",
  "In today's fast-paced world,",
  "It is evident that",
  "Moreover, one must acknowledge that"
];

const endings = [
  "Therefore, stakeholders should prioritize it for long-term success.",
  "This demonstrates its importance in building a better future.",
  "As a result, it should be considered an essential area of focus.",
  "Consequently, individuals and institutions must take it seriously.",
  "This highlights why it remains relevant in contemporary society."
];

function aiText(topic, angle, context, index) {
  const opener = openers[index % openers.length];
  const ending = endings[Math.floor(index / openers.length) % endings.length];
  return `${opener} ${topic.subject} ${angle.ai}, especially for ${context.where}. It enables them to ${context.result} and contributes to the broader development of ${topic.domain}. ${ending}`;
}

function humanText(topic, angle, context, index) {
  const variants = [
    `${topic.simple} ${angle.human}, especially for ${context.where}. It helps them ${context.result}, and ${context.example}.`,
    `${context.where[0].toUpperCase()}${context.where.slice(1)} can benefit from ${topic.simple} because it helps them ${context.result}. In real life, ${context.example}.`,
    `${topic.simple[0].toUpperCase()}${topic.simple.slice(1)} is useful because it ${topic.verb}. For ${context.where}, this often means they can ${context.result}.`,
    `The value of ${topic.simple} is simple: it helps ${context.where} ${context.result}. A practical example is that ${context.example}.`,
    `${topic.simple[0].toUpperCase()}${topic.simple.slice(1)} should not be treated as just a big idea. It matters because it helps ${context.where} ${context.result}.`
  ];
  return variants[index % variants.length];
}

const examples = [];

for (const topic of topics) {
  for (const angle of angles) {
    for (const context of contexts) {
      const index = examples.length;
      examples.push({
        input: aiText(topic, angle, context, index),
        output: humanText(topic, angle, context, index)
      });
    }
  }
}

const finalExamples = examples.slice(0, 1000);
const outputPath = path.join(__dirname, "dataset.jsonl");
const seedPath = path.join(__dirname, "synthetic_seed.jsonl");
const contents = finalExamples.map((example) => JSON.stringify(example)).join("\n") + "\n";

fs.writeFileSync(outputPath, contents, "utf8");
fs.writeFileSync(seedPath, contents, "utf8");
console.log(`Wrote ${finalExamples.length} examples to ${outputPath}`);
