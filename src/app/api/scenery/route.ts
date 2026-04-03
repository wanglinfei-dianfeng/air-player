import { NextRequest, NextResponse } from 'next/server';
import { generateImage } from '@/lib/imageUtils';

export async function POST(request: NextRequest) {
  try {
    const { fromCity, toCity, fromCountry, toCountry, distance } = await request.json();

    if (!fromCity || !toCity) {
      return NextResponse.json(
        { error: '缺少城市信息' },
        { status: 400 }
      );
    }

    // 生成航线风景图描述
    const prompt = generateRouteSceneryPrompt(fromCity, toCity, fromCountry, toCountry, distance);

    // 调用图片生成
    const imageUrl = await generateImage(prompt);

    return NextResponse.json({ 
      success: true, 
      imageUrl,
      prompt 
    });

  } catch (error) {
    console.error('生成航线风景图失败:', error);
    return NextResponse.json(
      { error: '生成图片失败' },
      { status: 500 }
    );
  }
}

// 根据航线信息生成风景描述
function generateRouteSceneryPrompt(
  fromCity: string, 
  toCity: string, 
  fromCountry?: string, 
  toCountry?: string,
  distance?: number
): string {
  const isInternational = fromCountry && toCountry && fromCountry !== toCountry;
  const isLongHaul = distance && distance > 3000;
  
  // 根据航线特点生成不同的风景描述
  const sceneryTypes = [
    'Aerial view of clouds over ocean at sunset with golden sunlight',
    'View from airplane window showing wing over snow-capped mountains',
    'Beautiful aerial view of coastline with blue ocean and white beaches',
    'Aerial view of green forests and winding rivers below',
    'Sunset view from airplane over layers of clouds',
    'Aerial view of city skyline at dusk with lights beginning to glow',
    'View of aircraft wing over vast desert landscape',
    'Aerial view of tropical islands surrounded by turquoise water',
  ];

  // 国际航线或长途航线选择更壮观的风景
  if (isInternational || isLongHaul) {
    const internationalScenery = [
      `Breathtaking aerial view of ${fromCity} to ${toCity} flight route, showing spectacular clouds and sky at 35000 feet, golden hour lighting, professional aviation photography`,
      `Stunning view from airplane cockpit flying from ${fromCity} to ${toCity}, layered clouds below, vibrant sunset colors, ultra high definition`,
      `Epic aerial journey from ${fromCity} to ${toCity}, vast ocean below with scattered islands, perfect blue sky, cinematic composition`,
    ];
    return internationalScenery[Math.floor(Math.random() * internationalScenery.length)];
  }

  // 国内或短途航线
  const domesticScenery = [
    `Beautiful aerial view during flight from ${fromCity} to ${toCity}, fluffy white clouds, blue sky, professional photography`,
    `Scenic airplane view on ${fromCity}-${toCity} route, landscape below, morning light, high quality image`,
    `Aerial photography of ${fromCity} to ${toCity} flight path, cloud formations, natural lighting, detailed shot`,
  ];

  return domesticScenery[Math.floor(Math.random() * domesticScenery.length)];
}
