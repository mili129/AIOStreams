import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  convertFlagToLanguage,
  getLanguagesAfterMarker,
  getRegexForTextAfterEmojis,
  extractInfoHashFromMagnet,
  reconcileStereoTags,
} from './utils.js';
import FileParser from './file.js';

const VALID_HASH = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

describe('extractInfoHashFromMagnet', () => {
  it('extracts a hex BTIH followed by another param', () => {
    assert.equal(
      extractInfoHashFromMagnet(`magnet:?xt=urn:btih:${VALID_HASH}&dn=test`),
      VALID_HASH
    );
  });

  it('extracts a hex BTIH at the end of the string', () => {
    assert.equal(
      extractInfoHashFromMagnet(`magnet:?xt=urn:btih:${VALID_HASH}`),
      VALID_HASH
    );
  });

  it('rejects a BTIH with a trailing character instead of truncating it', () => {
    assert.equal(
      extractInfoHashFromMagnet(`magnet:?xt=urn:btih:${VALID_HASH}a&dn=test`),
      undefined
    );
  });
});

describe('convertFlagToLanguage', () => {
  it('maps a recognized flag to its language', () => {
    assert.equal(convertFlagToLanguage('🇬🇧'), 'English');
    assert.equal(convertFlagToLanguage('🇫🇷'), 'French');
  });

  it('returns undefined for a flag with no mapped language', () => {
    assert.equal(convertFlagToLanguage('🇦🇶'), undefined);
  });

  it('returns undefined for non-flag input', () => {
    assert.equal(convertFlagToLanguage('xx'), undefined);
  });
});

describe('getLanguagesAfterMarker', () => {
  it('returns undefined when the marker is not present', () => {
    assert.equal(getLanguagesAfterMarker('hello world', '🎙️'), undefined);
  });

  it('extracts languages for flags after the marker', () => {
    assert.deepEqual(getLanguagesAfterMarker('🎙️ 🇬🇧 🇫🇷 rest', '🎙️'), [
      'English',
      'French',
    ]);
  });

  it('handles non-space whitespace between flags', () => {
    assert.deepEqual(getLanguagesAfterMarker('🎙️ 🇬🇧\t\n🇫🇷 rest', '🎙️'), [
      'English',
      'French',
    ]);
  });

  it('returns an empty array when the marker is present but no flag maps to a language', () => {
    assert.deepEqual(getLanguagesAfterMarker('🎙️ 🇦🇶 rest', '🎙️'), []);
  });

  it('returns undefined for null or undefined text', () => {
    assert.equal(getLanguagesAfterMarker(null, '🎙️'), undefined);
    assert.equal(getLanguagesAfterMarker(undefined, '🎙️'), undefined);
  });

  it('escapes regex metacharacters in the indicator', () => {
    // unescaped '.' would wrongly match any character as a stand-in marker
    assert.equal(getLanguagesAfterMarker('x🇬🇧🇫🇷 rest', '.'), undefined);
    assert.deepEqual(getLanguagesAfterMarker('x.🇩🇪🇮🇹 rest', '.'), [
      'German',
      'Italian',
    ]);
  });
});

describe('getRegexForTextAfterEmojis', () => {
  it('stops at a default-presentation emoji', () => {
    const re = getRegexForTextAfterEmojis(['🎞️']);
    assert.equal('🎞️ HEVC🎧 DD'.match(re)?.[1], 'HEVC');
  });

  it('stops at a text-presentation emoji forced via U+FE0F (e.g. gear)', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal(
      '🏷️ Extended Edition ⚙️ GROUP'.match(re)?.[1].trim(),
      'Extended Edition'
    );
  });

  it('stops at end of string', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal('🏷️ Extended Edition'.match(re)?.[1], 'Extended Edition');
  });

  it('stops at a newline', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal(
      '🏷️ Extended Edition\n📄 movie.mkv'.match(re)?.[1],
      'Extended Edition'
    );
  });

  it('matches any of multiple given emojis', () => {
    const re = getRegexForTextAfterEmojis(['📄', '📁']);
    assert.equal('📄 file.mkv\n👤 5'.match(re)?.[1], 'file.mkv');
    assert.equal('📁 folder\n👤 5'.match(re)?.[1], 'folder');
  });

  it('does not bleed into the next line for a marker-only line', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal('🏷️\n\nActual Text\n📄 movie.mkv'.match(re)?.[1], '');
  });

  it('does not leave a trailing \\r on CRLF input', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal(
      '🏷️ Extended Edition\r\n📄 movie.mkv'.match(re)?.[1],
      'Extended Edition'
    );
  });

  it('stops at U+2028/U+2029 line terminators', () => {
    const re = getRegexForTextAfterEmojis(['🏷️']);
    assert.equal(
      '🏷️ Extended Edition Bonus Text\n📄 movie.mkv'.match(re)?.[1],
      'Extended Edition'
    );
    assert.equal(
      '🏷️ Extended Edition Bonus Text\n📄 movie.mkv'.match(re)?.[1],
      'Extended Edition'
    );
  });

  it('does not throw for an emoji containing regex metacharacters', () => {
    const re = getRegexForTextAfterEmojis(['*️⃣']);
    assert.equal(
      '*️⃣ Extended Edition\n📄 movie.mkv'.match(re)?.[1],
      'Extended Edition'
    );
  });
});

describe('reconcileStereoTags', () => {
  const read = (name: string, titles: string[], folder?: string) => {
    const { title, visualTags } = reconcileStereoTags(
      FileParser.parse(name),
      [name, folder],
      titles
    );
    return { title, visualTags };
  };
  const avatar = ['Avatar', 'Avatar 3D'];

  for (const [name, tags] of [
    ['Avatar.3D.2009.1080p.BluRay.x264.mkv', ['3D']],
    ['Avatar.BD3D.2009.1080p.mkv', ['3D']],
    ['Avatar (3D) (2009) 1080p.mkv', ['3D']],
    ['Avatar 3D 1080p.mkv', ['3D']],
    ['Avatar.3D.MVC.1080p.mkv', ['3D']],
    ['3D.Avatar.2009.1080p.mkv', ['3D']],
    ['Avatar.2009.3D.1080p.BluRay.mkv', ['3D']],
    ['Avatar.3D.HSBS.2009.1080p.mkv', ['3D', 'H-SBS']],
    ['Avatar.2009.1080p.BluRay.mkv', []],
  ] as [string, string[]][]) {
    it(`reads ${name}`, () => {
      assert.deepEqual(read(name, avatar), {
        title: 'Avatar',
        visualTags: tags,
      });
    });
  }

  it('finds the tag in the folder name', () => {
    const { visualTags } = read(
      'Avatar.2009.1080p.mkv',
      avatar,
      'Avatar 3D 2009 1080p'
    );
    assert.deepEqual(visualTags, ['3D']);
  });

  it('tags a title that is not known word for word', () => {
    assert.deepEqual(read('Avatar.Extended.3D.2009.1080p.mkv', avatar), {
      title: 'Avatar Extended 3D',
      visualTags: ['3D'],
    });
  });

  it('leaves 2D releases of films named 3D alone', () => {
    for (const [name, titles] of [
      ['Step.Up.3D.2010.1080p.BluRay.mkv', ['Step Up 3D', 'Step Up 3']],
      ['Step.Up.3D.2010.1080p.BluRay.mkv', ['Step Up 3', 'Step Up 3D']],
      ['Piranha.3D.2010.1080p.mkv', ['Piranha 3D', 'Piranha']],
      ['Spy.Kids.3-D.Game.Over.2003.1080p.mkv', ['Spy Kids 3-D: Game Over']],
    ] as [string, string[]][]) {
      assert.deepEqual(read(name, titles).visualTags, [], name);
    }
  });

  it('still tags their 3D releases', () => {
    const { title, visualTags } = read('Step.Up.3D.2010.3D.1080p.BluRay.mkv', [
      'Step Up 3D',
    ]);
    assert.deepEqual([title, visualTags], ['Step Up 3D', ['3D']]);
  });

  it('does not take Auro-3D for a 3D picture', () => {
    const { visualTags } = read('Auro.3D.Demo.2013.1080p.mkv', ['Demo']);
    assert.deepEqual(visualTags, []);
  });
});
