// Port of UserGatewayInterface — AddressDto fields finalize in L.
export interface AddressDto {
    id: number;
    userId: number;
    country_code: string;
    /** Minimal surface; L extends with the full column set. */
    [key: string]: unknown;
}

export interface UserGateway {
    isUserAddressValid(userId: number | string, addressId: number | string): boolean;
    getAddress(userId: number | string, addressId: number | string): AddressDto | null;
    getUserNamesByIds(ids: Array<number | string>): Record<number, string>;
}
