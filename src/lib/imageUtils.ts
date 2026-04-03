import { headers } from 'next/headers';

/**
 * 检测是否运行在 Coze 平台
 */
async function isCozePlatform(): Promise<boolean> {
  try {
    const headersList = await headers();
    // Coze 平台会有特定的请求头
    return headersList.has('x-coze-request') || 
           process.env.COZE_PROJECT_ENV !== undefined;
  } catch {
    return false;
  }
}

/**
 * 生成图片 - 支持多平台
 * @param prompt 图片描述
 * @param size 图片尺寸，默认2K
 * @returns 生成的图片URL
 */
export async function generateImage(prompt: string, size: string = '2K'): Promise<string> {
  const onCoze = await isCozePlatform();
  
  if (onCoze) {
    // Coze 平台：使用 coze-coding-dev-sdk
    try {
      const { ImageGenerationClient, Config, HeaderUtils } = await import('coze-coding-dev-sdk');
      
      const headersList = await headers();
      const customHeaders = HeaderUtils.extractForwardHeaders(headersList);
      
      const config = new Config();
      const client = new ImageGenerationClient(config, customHeaders);
      
      const response = await client.generate({
        prompt,
        size,
        watermark: false,
      });
      
      const helper = client.getResponseHelper(response);
      
      if (helper.success && helper.imageUrls.length > 0) {
        return helper.imageUrls[0];
      } else {
        throw new Error(helper.errorMessages.join(', ') || '图片生成失败');
      }
    } catch (error) {
      console.error('Coze 图片生成失败，使用占位图:', error);
      return getPlaceholderImage(prompt);
    }
  } else {
    // Vercel 或其他平台：使用占位图服务
    return getPlaceholderImage(prompt);
  }
}

/**
 * 获取占位图（用于非 Coze 平台）
 */
function getPlaceholderImage(prompt: string): string {
  // 使用 Unsplash 占位图服务
  // 根据关键词选择合适的风景图
  const keywords = extractKeywords(prompt);
  const seed = Math.floor(Math.random() * 1000);
  return `https://source.unsplash.com/1920x1080/?${keywords}&sig=${seed}`;
}

/**
 * 从 prompt 提取关键词
 */
function extractKeywords(prompt: string): string {
  const keywordMap: Record<string, string> = {
    'flight': 'airplane,sky,clouds',
    'aerial': 'aerial,landscape,nature',
    'sunset': 'sunset,sky,clouds',
    'ocean': 'ocean,sea,water',
    'mountain': 'mountain,peak,nature',
    'city': 'city,skyline,urban',
    'island': 'island,tropical,beach',
    'desert': 'desert,sand,dunes',
    'forest': 'forest,trees,nature',
    'airport': 'airport,airplane,aviation',
  };
  
  const lowerPrompt = prompt.toLowerCase();
  
  for (const [key, value] of Object.entries(keywordMap)) {
    if (lowerPrompt.includes(key)) {
      return value;
    }
  }
  
  return 'nature,landscape,travel';
}

/**
 * 批量生成图片
 * @param prompts 图片描述数组
 * @param size 图片尺寸，默认2K
 * @returns 生成的图片URL数组
 */
export async function generateImages(prompts: string[], size: string = '2K'): Promise<string[]> {
  return Promise.all(prompts.map(prompt => generateImage(prompt, size)));
}
