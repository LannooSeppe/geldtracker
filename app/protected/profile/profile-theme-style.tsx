import { getCurrentProfile } from "./profile-data";

export async function ProfileThemeStyle() {
  const { profile } = await getCurrentProfile();
  const hue = profile.accentHue;
  if (hue === null) return null;

  return <style>{`
    #geldtracker-shell {
      --background: ${hue} 36% 98%;
      --primary: ${hue} 65% 23%;
      --primary-foreground: 0 0% 100%;
      --accent: ${hue} 52% 93%;
      --muted: ${hue} 30% 94%;
      --border: ${hue} 22% 85%;
      --ring: ${hue} 65% 35%;
    }
    .dark #geldtracker-shell {
      --background: ${hue} 24% 8%;
      --card: ${hue} 20% 12%;
      --primary: ${hue} 78% 77%;
      --primary-foreground: 225 28% 12%;
      --accent: ${hue} 27% 21%;
      --muted: ${hue} 20% 17%;
      --border: ${hue} 21% 25%;
      --ring: ${hue} 75% 71%;
    }
  `}</style>;
}
