import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AddressTab } from '@/components/settings/AddressTab';
import { AddressForm } from '@/components/settings/AddressForm';
import { AddressSearchDialog } from '@/components/settings/AddressSearchDialog';
import { DeleteAddressDialog } from '@/components/settings/DeleteAddressDialog';

// Mock fetch
global.fetch = vi.fn();

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Mock useToast
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

const mockAddresses = [
  {
    id: 'address-1',
    type: 'SHIPPING' as const,
    name: '본사',
    address: '서울시 강남구 테헤란로 123',
    detailAddress: '456호',
    postalCode: '12345',
    phone: '010-1234-5678',
    isDefault: true,
    createdAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'address-2',
    type: 'RETURN' as const,
    name: '반품센터',
    address: '서울시 서초구 서초대로 789',
    detailAddress: '101호',
    postalCode: '54321',
    phone: '010-8765-4321',
    isDefault: false,
    createdAt: '2024-01-02T00:00:00Z',
  },
];

describe('AddressTab', () => {
  const mockSite = { id: 'site-1', name: 'Test Site' };

  beforeEach(() => {
    vi.clearAllMocks();
    (fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ addresses: mockAddresses }),
    });
  });

  it('should render address list correctly', async () => {
    render(<AddressTab site={mockSite} onSiteUpdate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('주소 관리')).toBeInTheDocument();
      expect(screen.getByText('출고지 주소')).toBeInTheDocument();
      expect(screen.getByText('반품지 주소')).toBeInTheDocument();
    });

    // 주소 카드들이 렌더링되는지 확인
    await waitFor(() => {
      expect(screen.getByText('본사')).toBeInTheDocument();
      expect(screen.getByText('반품센터')).toBeInTheDocument();
      expect(screen.getByText('기본 주소')).toBeInTheDocument();
    });
  });

  it('should show add address form when clicking add button', async () => {
    render(<AddressTab site={mockSite} onSiteUpdate={vi.fn()} />);

    await waitFor(() => {
      const addButton = screen.getByRole('button', { name: /새 주소 추가/ });
      fireEvent.click(addButton);
    });

    expect(screen.getAllByText('새 주소 추가')).toHaveLength(2); // Button and form title
  });

  it('should handle set default address', async () => {
    (fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ addresses: mockAddresses }),
    }).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ success: true }),
    }).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ addresses: mockAddresses }),
    });

    render(<AddressTab site={mockSite} onSiteUpdate={vi.fn()} />);

    await waitFor(() => {
      const setDefaultButton = screen.getByText('기본 설정');
      fireEvent.click(setDefaultButton);
    });

    expect(fetch).toHaveBeenCalledWith(
      '/api/sites/site-1/addresses/address-2/set-default',
      { method: 'PATCH' }
    );
  });

  it('should show empty state when no addresses', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ addresses: [] }),
    });

    render(<AddressTab site={mockSite} onSiteUpdate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('등록된 출고지 주소가 없습니다')).toBeInTheDocument();
      expect(screen.getByText('등록된 반품지 주소가 없습니다')).toBeInTheDocument();
    });
  });
});

describe('AddressForm', () => {
  const mockProps = {
    siteId: 'site-1',
    onComplete: vi.fn(),
    onCancel: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render form fields correctly', () => {
    render(<AddressForm {...mockProps} />);

    expect(screen.getByText('주소 타입')).toBeInTheDocument();
    expect(screen.getByLabelText('주소명')).toBeInTheDocument();
    expect(screen.getByText('주소')).toBeInTheDocument();
    expect(screen.getByLabelText('우편번호')).toBeInTheDocument();
    expect(screen.getByLabelText('상세주소')).toBeInTheDocument();
    expect(screen.getByLabelText('전화번호')).toBeInTheDocument();
    expect(screen.getByLabelText('기본 주소로 설정')).toBeInTheDocument();
  });

  it('should validate required fields', async () => {
    render(<AddressForm {...mockProps} />);

    const submitButton = screen.getByText('추가');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('주소명을 입력해주세요')).toBeInTheDocument();
      expect(screen.getByText('주소를 입력해주세요')).toBeInTheDocument();
      expect(screen.getByText('상세주소를 입력해주세요')).toBeInTheDocument();
      expect(screen.getByText('우편번호를 입력해주세요')).toBeInTheDocument();
      expect(screen.getByText('전화번호를 입력해주세요')).toBeInTheDocument();
    });
  });

  it('should validate phone number format', async () => {
    render(<AddressForm {...mockProps} />);

    const phoneInput = screen.getByLabelText('전화번호');
    fireEvent.change(phoneInput, { target: { value: '123456789' } });

    const submitButton = screen.getByText('추가');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('올바른 전화번호를 입력해주세요 (예: 010-1234-5678)')).toBeInTheDocument();
    });
  });

  it('should validate postal code format', async () => {
    render(<AddressForm {...mockProps} />);

    const postalCodeInput = screen.getByLabelText('우편번호');
    fireEvent.change(postalCodeInput, { target: { value: '123' } });

    const submitButton = screen.getByText('추가');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('올바른 우편번호를 입력해주세요 (5자리 숫자)')).toBeInTheDocument();
    });
  });

  it('should submit form with valid data', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true }),
    });

    render(<AddressForm {...mockProps} />);

    // 폼 필드 채우기
    fireEvent.change(screen.getByLabelText('주소명'), { target: { value: '테스트 주소' } });
    fireEvent.change(screen.getByLabelText('상세주소'), { target: { value: '101호' } });
    fireEvent.change(screen.getByLabelText('우편번호'), { target: { value: '12345' } });
    fireEvent.change(screen.getByLabelText('전화번호'), { target: { value: '010-1234-5678' } });

    // 주소 검색 결과 시뮬레이션
    const addressInput = screen.getByPlaceholderText('주소를 입력하거나 검색하세요');
    fireEvent.change(addressInput, { target: { value: '서울시 강남구 테헤란로 123' } });

    const submitButton = screen.getByText('추가');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/sites/site-1/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'SHIPPING',
          name: '테스트 주소',
          address: '서울시 강남구 테헤란로 123',
          detailAddress: '101호',
          postalCode: '12345',
          phone: '010-1234-5678',
          isDefault: false,
        }),
      });
    });
  });
});

describe('AddressSearchDialog', () => {
  const mockProps = {
    onSelect: vi.fn(),
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        results: [
          {
            address: '서울시 강남구 테헤란로 152',
            roadAddress: '서울시 강남구 테헤란로 152',
            jibunAddress: '서울시 강남구 역삼동 737',
            postalCode: '06236',
          },
        ],
      }),
    });
  });

  it('should render search dialog correctly', () => {
    render(<AddressSearchDialog {...mockProps} />);

    expect(screen.getByText('주소 검색')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('도로명, 건물명, 지번 등을 입력하세요')).toBeInTheDocument();
    expect(screen.getByText('검색')).toBeInTheDocument();
  });

  it('should perform address search', async () => {
    render(<AddressSearchDialog {...mockProps} />);

    const searchInput = screen.getByPlaceholderText('도로명, 건물명, 지번 등을 입력하세요');
    fireEvent.change(searchInput, { target: { value: '테헤란로' } });

    const searchButton = screen.getByText('검색');
    fireEvent.click(searchButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/address/search?q=%ED%85%8C%ED%97%A4%EB%9E%80%EB%A1%9C');
    });

    await waitFor(() => {
      expect(screen.getByText('1개의 주소를 찾았습니다')).toBeInTheDocument();
      expect(screen.getByText('서울시 강남구 테헤란로 152')).toBeInTheDocument();
    });
  });

  it('should select address from search results', async () => {
    render(<AddressSearchDialog {...mockProps} />);

    const searchInput = screen.getByPlaceholderText('도로명, 건물명, 지번 등을 입력하세요');
    fireEvent.change(searchInput, { target: { value: '테헤란로' } });

    const searchButton = screen.getByText('검색');
    fireEvent.click(searchButton);

    await waitFor(() => {
      expect(screen.getByText('1개의 주소를 찾았습니다')).toBeInTheDocument();
    });

    const addressResult = screen.getByText('서울시 강남구 테헤란로 152');
    fireEvent.click(addressResult);

    expect(mockProps.onSelect).toHaveBeenCalledWith({
      address: '서울시 강남구 테헤란로 152',
      postalCode: '06236',
    });
  });
});

describe('DeleteAddressDialog', () => {
  const mockAddress = {
    id: 'address-1',
    type: 'SHIPPING' as const,
    name: '본사',
    address: '서울시 강남구 테헤란로 123',
    detailAddress: '456호',
    postalCode: '12345',
    phone: '010-1234-5678',
    isDefault: true,
  };

  const mockProps = {
    address: mockAddress,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  it('should render delete confirmation dialog', () => {
    render(<DeleteAddressDialog {...mockProps} />);

    expect(screen.getByText('주소 삭제 확인')).toBeInTheDocument();
    expect(screen.getByText('다음 주소를 삭제하시겠습니까?')).toBeInTheDocument();
    expect(screen.getByText('본사')).toBeInTheDocument();
    expect(screen.getByText('(출고지)')).toBeInTheDocument();
    expect(screen.getByText('기본 주소')).toBeInTheDocument();
  });

  it('should show warning for default address deletion', () => {
    render(<DeleteAddressDialog {...mockProps} />);

    expect(screen.getByText(/기본 주소를 삭제하면 다른 주소를 기본으로 설정해야 합니다/)).toBeInTheDocument();
  });

  it('should call onConfirm when delete button clicked', () => {
    render(<DeleteAddressDialog {...mockProps} />);

    const deleteButton = screen.getByText('삭제');
    fireEvent.click(deleteButton);

    expect(mockProps.onConfirm).toHaveBeenCalled();
  });

  it('should call onCancel when cancel button clicked', () => {
    render(<DeleteAddressDialog {...mockProps} />);

    const cancelButton = screen.getByText('취소');
    fireEvent.click(cancelButton);

    expect(mockProps.onCancel).toHaveBeenCalled();
  });
});