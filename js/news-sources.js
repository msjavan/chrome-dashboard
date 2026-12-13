const peivastTopic = topic => "https://peivast.com/?" + new URLSearchParams({s: topic, feed: "rss2"});

export const newsSources = {
  fa: [
    ["سازمان فناوری اطلاعات ایران", "https://ito.gov.ir/rss"],
    ["مرکز مدیریت راهبردی افتا", "https://afta.gov.ir/اخبار-مرکز-مدیریت-راهبردی-افتا"],
    ["سازمان نظام صنفی رایانه‌ای کشور", "https://www.irannsr.org/fa/", "guild-page"],
    ["نظام صنفی رایانه‌ای تهران", "https://tehran.irannsr.org/", "guild-page"],
    ["وزارت ارتباطات و فناوری اطلاعات", "https://www.ict.gov.ir/fa/news/rss"],
    ["پیوست", "https://peivast.com/feed"],
    ["مهر · دانشگاه و فناوری", "https://www.mehrnews.com/rss/tp/5"],
    ["زومیت", "https://www.zoomit.ir/feed/"],
    ["دیجیاتو", "https://digiato.com/feed"],
    ["راه پرداخت", "https://way2pay.ir/feed/"],
    ["پیوست · فناوری کوانتومی", peivastTopic("کوانتوم")],
    ["پیوست · هوش مصنوعی", peivastTopic("هوش مصنوعی")],
    ["هوشیو · هوش مصنوعی", "https://hooshio.com/feed/"],
  ],
  en: [
    ["AWS News Blog", "https://aws.amazon.com/blogs/aws/feed/"],
    ["Microsoft Azure Infrastructure", "https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/board?board.id=AzureInfrastructureBlog"],
    ["Google Cloud Compute Engine", "https://docs.cloud.google.com/feeds/compute-release-notes.xml"],
    ["Cloud Native Computing Foundation", "https://www.cncf.io/blog/feed/"],
    ["DatacenterDynamics", "https://www.datacenterdynamics.com/en/rss/"],
    ["Data Center Knowledge", "https://www.datacenterknowledge.com/rss.xml"],
    ["Uptime Institute Journal", "https://journal.uptimeinstitute.com/feed/"],
    ["UK Government Digital Service", "https://gds.blog.gov.uk/feed/"],
    ["NIST Cybersecurity Insights", "https://www.nist.gov/blogs/cybersecurity-insights/rss.xml"],
    ["UK National Cyber Security Centre", "https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml"],
    ["Cloudflare Blog", "https://blog.cloudflare.com/rss/"],
    ["MIT Technology Review", "https://www.technologyreview.com/feed/"],
    ["MIT News · Quantum Computing", "https://news.mit.edu/rss/topic/quantum-computing"],
    ["Quantum Computing Report", "https://quantumcomputingreport.com/feed/"],
    ["The Quantum Insider", "https://thequantuminsider.com/feed/"],
    ["MIT News · Artificial Intelligence", "https://news.mit.edu/rss/topic/artificial-intelligence2"],
    ["Google DeepMind", "https://deepmind.google/blog/rss.xml"],
    ["OpenAI News", "https://openai.com/news/rss.xml"],
  ],
};

export const allNewsSources = Object.values(newsSources).flat();
export const isNewsSourceEnabled = (settings, url) => settings?.[url] !== false;
