import { deleteRequest, getRequest, patchRequest, postRequest } from "@/shared/lib/api-client";
import type { CarouselSlide, CarouselSlidePayload } from "../data/schema";
import { type PaginatedResponse, type SingleResponse } from "@/shared/types/common.types";

const BASE_URL = "carousel/admin/carousels/$id/slides";

export async function createSlide(carouselId: string, request: CarouselSlidePayload): Promise<CarouselSlide> {
  const { data } = await postRequest<SingleResponse<CarouselSlide>, CarouselSlidePayload>(getUrl(carouselId), request);
  return data as CarouselSlide;
}

export function updateSlide(carouselId: string, id: string, data: CarouselSlidePayload): Promise<CarouselSlide> {
  return patchRequest<CarouselSlide, CarouselSlidePayload>(getUrl(carouselId, id), data);
}

export function fetchSlides(carouselId: string, queryParams = {}){
  return getRequest<PaginatedResponse<CarouselSlide>>(getUrl(carouselId), queryParams);
}

export async function fetchOneSlide(carouselId: string, id: string): Promise<CarouselSlide>{
  const { data } = await getRequest<SingleResponse<CarouselSlide>>(getUrl(carouselId, id));
  return data as CarouselSlide;
}

export function deleteSlide(carouselId: string, id: string) {
  return deleteRequest(getUrl(carouselId, id));
}

/**
 * Atomic, complete-set reorder: the backend requires the ordered ids of
 * every slide of the carousel and renumbers 1..N in one transaction.
 */
export function reorderSlides(carouselId: string, slideIds: number[]) {
  return patchRequest(`${getUrl(carouselId)}/reorder`, { slides: slideIds });
}

function getUrl(carouselId: string, id?: string): string {
  const url = BASE_URL.replace("$id", carouselId);
  return typeof id !== 'undefined' ? `${url}/${id}` : url;
}
