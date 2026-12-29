param(
  [Parameter(Mandatory = $true)][string]$PfxPath,
  [Parameter(Mandatory = $true)][string]$CerPath,
  [Parameter(Mandatory = $true)][string]$Password
)

$ErrorActionPreference = 'Stop'
$secure = ConvertTo-SecureString -String $Password -AsPlainText -Force
$cert = New-SelfSignedCertificate `
  -Type CodeSigningCert `
  -Subject 'CN=Chen_Zhenyan, O=Chen_Zhenyan, C=CN' `
  -KeyUsage DigitalSignature `
  -FriendlyName 'MC Dev Studio Local Signing' `
  -CertStoreLocation 'Cert:\CurrentUser\My' `
  -KeyExportPolicy Exportable `
  -KeyLength 2048 `
  -HashAlgorithm sha256 `
  -NotAfter (Get-Date).AddYears(3)

Export-PfxCertificate -Cert $cert -FilePath $PfxPath -Password $secure | Out-Null
Export-Certificate -Cert $cert -FilePath $CerPath -Type CERT | Out-Null
Write-Output $cert.Thumbprint
