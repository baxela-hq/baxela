import { deleteRequest, getRequest, patchRequest, postRequest } from "@/shared/lib/api-client";
import type { Carousel, CarouselForm } from "../data/schema";
import { type PaginatedResponse, type SingleResponse } from "@/shared/types/common.types";

const BASE_URL = "carousel/admin/carousels";

export async function createCarousel(request: CarouselForm): Promise<Carousel> {
  const { data } = await postRequest<SingleResponse<Carousel>, CarouselForm>(BASE_URL, request);
  return data as Carousel;
}

export function updateCarousel(id: string, data: CarouselForm): Promise<Carousel> {
  return patchRequest<Carousel, CarouselForm>(`${BASE_URL}/${id}`, data);
}

export function fetchCarousels(queryParams = {}){
  return getRequest<PaginatedResponse<Carousel>>(BASE_URL, queryParams);
}

export async function fetchOneCarousel(id: string): Promise<Carousel>{
  const { data } = await getRequest<SingleResponse<Carousel>>(`${BASE_URL}/${id}`);
  return data as Carousel;
}

export function deleteCarousel(id: string) {
  return deleteRequest(`${BASE_URL}/${id}`);
}
