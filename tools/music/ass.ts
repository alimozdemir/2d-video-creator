/**
 * The song names as an ASS (Advanced SubStation Alpha) subtitle file, burned into the picture by ffmpeg's libass.
 * One event per song, bottom left, fading in a moment after the song starts.
 */
import type { Mix } from './config.ts';
import { fill, type Timeline } from './playlist.ts';

/** #RRGGBB and an opacity → &HAABBGGRR, where AA is transparency. */
function assColor(hex: string, opacity = 1): string {
  const [r, g, b] = [1, 3, 5].map((i) => hex.slice(i, i + 2).toUpperCase());
  const alpha = Math.round((1 - opacity) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `&H${alpha}${b}${g}${r}`;
}

/** h:mm:ss.cc */
function assTime(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  const two = (x: number) => String(x).padStart(2, '0');
  return `${h}:${two(m)}:${two(s)}.${two(c)}`;
}

/** Braces start override tags and a backslash starts an escape, so neither may come through from a song name. */
const plain = (text: string) => text.replace(/\\/g, '/').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, ' ');

export function titlesAss(mix: Mix, timeline: Timeline, width: number, height: number): string {
  const t = mix.titles;
  // the script is laid out for a 1080-pixel-high picture and libass scales it to the video
  const resY = 1080, resX = Math.round((resY * width) / height);
  const style = (name: string, size: number, colour: string) => [
    name, t.font, size, assColor(colour), assColor(colour), assColor(t.shadowColor, t.shadowOpacity), assColor(t.shadowColor, t.shadowOpacity * 0.6),
    t.bold ? -1 : 0, t.italic ? -1 : 0, 0, 0, 100, 100, 0.5, 0, 1, t.halo, 0, 1, t.marginLeft, t.marginLeft, t.marginBottom, 1,
  ].join(',');
  const events = timeline.slots.flatMap(({ song, start, play }) => {
    const from = start + t.delaySeconds;
    // the name never outlasts its song
    const to = Math.min(from + t.showSeconds, start + play - 0.5);
    if (to - from < 1) return [];
    const main = plain(fill(t.text, song)), sub = plain(fill(t.subtext, song));
    if (!main && !sub) return [];
    const blur = t.blur ? `\\blur${t.blur}` : '';
    const text = `{\\fad(${t.fadeInMs},${t.fadeOutMs})${blur}}${main}${sub ? `\\N{\\rSub${blur}}${sub}` : ''}`;
    return [`Dialogue: 0,${assTime(from)},${assTime(to)},Title,,0,0,0,,${text}`];
  });
  return [
    '[Script Info]',
    '; song names for the music video, written by npm run music',
    'ScriptType: v4.00+',
    `PlayResX: ${resX}`,
    `PlayResY: ${resY}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    'YCbCr Matrix: TV.709',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: ${style('Title', t.size, t.color)}`,
    `Style: ${style('Sub', t.subSize, t.subColor)}`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events,
    '',
  ].join('\n');
}
