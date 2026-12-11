import { describe, expect, it } from 'vitest';
import { buildProjectFromImport, classifyLayerRole } from '../src/services/assetImporter';

describe('classifyLayerRole', () => {
  it('recognizes English Live2D-style naming conventions', () => {
    expect(classifyLayerRole('01_hair_back.png')).toBe('hair_back');
    expect(classifyLayerRole('10_iris_l.png')).toBe('iris_l');
    expect(classifyLayerRole('11_iris_r.png')).toBe('iris_r');
    expect(classifyLayerRole('20_mouth_open.png')).toBe('mouth_open');
    expect(classifyLayerRole('22_earring_l.png')).toBe('earring_l');
    expect(classifyLayerRole('26_hair_front.png')).toBe('hair_front');
  });

  it('recognizes Chinese layer naming conventions', () => {
    expect(classifyLayerRole('后发.png')).toBe('hair_back');
    expect(classifyLayerRole('前发刘海.png')).toBe('hair_front');
    expect(classifyLayerRole('左瞳孔.png')).toBe('iris_l');
    expect(classifyLayerRole('右眼白.png')).toBe('eye_white_r');
    expect(classifyLayerRole('腮红.png')).toBe('blush');
    expect(classifyLayerRole('左耳饰.png')).toBe('earring_l');
    expect(classifyLayerRole('身体.png')).toBe('body');
  });

  it('builds a valid sorted AvatarProject with physics enabled on hair/earrings', () => {
    const project = buildProjectFromImport('Test Luna', {
      suggestedName: 'Test Luna',
      canvasWidth: 1024,
      canvasHeight: 1280,
      items: [
        { filename: '03_hair_front.png', dataUrl: '', role: 'hair_front', displayName: '刘海', width: 1024, height: 1280 },
        { filename: '01_body.png', dataUrl: '', role: 'body', displayName: '身体', width: 1024, height: 1280 },
        { filename: '02_head.png', dataUrl: '', role: 'head', displayName: '头部', width: 1024, height: 1280 },
      ],
    });

    expect(project.name).toBe('Test Luna');
    expect(project.layers.map((l) => l.role)).toEqual(['body', 'head', 'hair_front']);
    expect(project.layers[2].physics.enabled).toBe(true);
    expect(project.layers[0].physics.enabled).toBe(false);
  });
});
